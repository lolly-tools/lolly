// SPDX-License-Identifier: MPL-2.0
// === lolly:shared sculpt - canonical source; edit here and run pnpm run sync:shared ===
// ── the sculptor ─────────────────────────────────────────────────────────────
// A small signed-distance modeller and ray caster. Shapes are described by how far a point is from
// them, so an arm can grow out of a body with no seam, a mouth can be carved instead of stuck on, and
// every edge, shadow and highlight is worked out per pixel at whatever size is asked for.
// Coordinates: x to the viewer's right, y up, z towards the viewer. A figure stands about 12 units tall on y = 0.
const Sculpt = (() => {
  const ELL = 0,
    BEZ = 1,
    LOFT = 2,
    BOX = 3,
    CONE = 4,
    RING = 5,
    EXTR = 6,
    LID = 7,
    HALF = 8;
  const S = 37; // numbers per shape
  const BAND = 0.38; // how near a shape has to be for a cell to list it
  const RADDEG = Math.PI / 180;
  const FAR = new Map();
  const hyp = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
  const unit = (v) => {
    const l = hyp(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const step01 = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  // ── frames ───────────────────────────────────────────────────────────────────
  // A frame is [ax ay az, bx by bz, cx cy cz, ox oy oz]: three axes and an origin.
  const WORLD = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  const at = (f, x, y, z) => [
    f[0] * x + f[3] * y + f[6] * z + f[9],
    f[1] * x + f[4] * y + f[7] * z + f[10],
    f[2] * x + f[5] * y + f[8] * z + f[11],
  ];
  const dir = (f, x, y, z) => [
    f[0] * x + f[3] * y + f[6] * z,
    f[1] * x + f[4] * y + f[7] * z,
    f[2] * x + f[5] * y + f[8] * z,
  ];
  const into = (f, p) => {
    const x = p[0] - f[9],
      y = p[1] - f[10],
      z = p[2] - f[11];
    return [
      f[0] * x + f[1] * y + f[2] * z,
      f[3] * x + f[4] * y + f[5] * z,
      f[6] * x + f[7] * y + f[8] * z,
    ];
  };
  /** Move to (x, y, z), then turn: roll about z, yaw about y, pitch about x (all in degrees). */
  function frame(f, x = 0, y = 0, z = 0, roll = 0, yaw = 0, pitch = 0) {
    const cr = Math.cos(roll * RADDEG),
      sr = Math.sin(roll * RADDEG),
      cy = Math.cos(yaw * RADDEG),
      sy = Math.sin(yaw * RADDEG),
      cp = Math.cos(pitch * RADDEG),
      sp = Math.sin(pitch * RADDEG);
    // yaw * pitch * roll
    const X = [cy * cr + sy * sp * sr, cp * sr, -sy * cr + cy * sp * sr],
      Y = [-cy * sr + sy * sp * cr, cp * cr, sy * sr + cy * sp * cr],
      Z = [sy * cp, -sp, cy * cp];
    return [...dir(f, ...X), ...dir(f, ...Y), ...dir(f, ...Z), ...at(f, x, y, z)];
  }
  /** A frame at `o` whose y runs along `up` and whose z leans towards `face`. */
  function aim(o, up, face) {
    const y = unit(up);
    let x = cross(y, face);
    if (hyp(...x) < 1e-4) x = cross(y, [0.3, 0.2, 1]);
    x = unit(x);
    const z = cross(x, y);
    return [...x, ...y, ...z, ...o];
  }

  // ── shapes ───────────────────────────────────────────────────────────────────
  function model() {
    const N = [],
      tables = [],
      polys = [];
    let group = 0,
      skinK = 0,
      chain = 0,
      fine = 0,
      part = 0;
    /** Everything after this belongs to a new solid that keeps a crisp edge against the rest. */
    const solid = (k = 0, o = {}) => {
      group++;
      skinK = k;
      fine = o.fine ? 1 : 0;
      part = o.part == null ? 0 : o.part + 1;
      return group;
    };
    function add(type, f, mat, k, op, params, bound) {
      const a = new Array(S).fill(0);
      a[0] = type;
      a[1] = f[9];
      a[2] = f[10];
      a[3] = f[11];
      for (let i = 0; i < 9; i++) a[4 + i] = f[i];
      for (let i = 0; i < params.length; i++) a[13 + i] = params[i];
      a[24] = k == null ? skinK : k;
      a[25] = op ? 1 : 0;
      a[26] = group;
      a[27] = mat;
      a[28] = bound || 0;
      a[29] = type === BEZ ? chain : 0;
      a[35] = fine;
      a[36] = part;
      N.push(a);
      return N.length - 1;
    }
    /** One bend of a tube. A tight one goes in as gentler pieces, or a point inside the fold could not tell which side is nearer. */
    function arc(mat, a, b, c, ka, kb, cut, deep) {
      const u = b.map((v, i) => v - a[i]),
        w = c.map((v, i) => v - b[i]),
        turn = u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
      if (deep < 2 && turn < 0.5 * hyp(u[0], u[1], u[2]) * hyp(w[0], w[1], w[2])) {
        const p = a.map((v, i) => (v + b[i]) / 2),
          q = b.map((v, i) => (v + c[i]) / 2),
          o = p.map((v, i) => (v + q[i]) / 2),
          k = (ka + kb) / 2;
        arc(mat, a, p, o, ka, k, cut, deep + 1);
        arc(mat, o, q, c, k, kb, cut, deep + 1);
        return;
      }
      add(
        BEZ,
        [...WORLD.slice(0, 9), a[0], a[1], a[2]],
        mat,
        ka,
        cut,
        [u[0], u[1], u[2], c[0] - a[0], c[1] - a[1], c[2] - a[2], a[3], b[3], c[3], kb],
        0
      );
    }
    const m = {
      solid,
      tables,
      polys,
      list: N,
      ellipsoid: (f, mat, r, o = {}) => add(ELL, f, mat, o.k, o.cut, r),
      /** A tube along a smooth curve through `pts` ([x, y, z, radius] in the frame). k may run from one value to another. */
      tube(f, mat, pts, o = {}) {
        const P = pts.map((p) => [...at(f, p[0], p[1], p[2]), p[3]]),
          n = P.length;
        const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
        const k0 = o.k == null ? skinK : o.k,
          k1 = o.k1 == null ? k0 : o.k1;
        if (n === 2) P.splice(1, 0, mid(P[0], P[1]));
        chain++;
        const Q = P.length;
        for (let i = 1; i < Q - 1; i++) {
          const a = i === 1 ? P[0] : mid(P[i - 1], P[i]),
            b = P[i],
            c = i === Q - 2 ? P[Q - 1] : mid(P[i], P[i + 1]);
          const ka = mix(k0, k1, (i - 1) / (Q - 2)),
            kb = mix(k0, k1, i / (Q - 2));
          arc(mat, a, b, c, ka, kb, o.cut, 0);
        }
      },
      /** Cross-sections up the y axis: [y, half width, z of the back, z of the widest part, z of the front]. */
      loft(f, mat, rows, o = {}) {
        const n = 256,
          y0 = rows[0][0],
          y1 = rows[rows.length - 1][0],
          T = new Float64Array((n + 1) * 8);
        const cr = (k, y) => {
          // monotone-ish cubic through the rows
          let i = 0;
          while (i < rows.length - 2 && rows[i + 1][0] < y) i++;
          const a = rows[Math.max(0, i - 1)],
            b = rows[i],
            c = rows[i + 1],
            d = rows[Math.min(rows.length - 1, i + 2)],
            h = c[0] - b[0],
            t = (y - b[0]) / h,
            v = (r) =>
              k === 1
                ? r[1] * r[1]
                : k === 2
                  ? (r[3] - r[2]) * (r[3] - r[2])
                  : k === 4
                    ? (r[4] - r[3]) * (r[4] - r[3])
                    : r[3];
          let mb = i ? (v(c) - v(a)) / (c[0] - a[0]) : (v(c) - v(b)) / h,
            mc = i < rows.length - 2 ? (v(d) - v(b)) / (d[0] - b[0]) : (v(c) - v(b)) / h;
          const s = (v(c) - v(b)) / h;
          if (k !== 3) {
            if (s === 0) mb = mc = 0;
            else {
              const lim = 3 * Math.abs(s);
              mb = Math.sign(mb) === Math.sign(s) ? Math.sign(s) * Math.min(Math.abs(mb), lim) : 0;
              mc = Math.sign(mc) === Math.sign(s) ? Math.sign(s) * Math.min(Math.abs(mc), lim) : 0;
            }
          }
          const t2 = t * t,
            t3 = t2 * t;
          return (
            (2 * t3 - 3 * t2 + 1) * v(b) +
            (t3 - 2 * t2 + t) * h * mb +
            (-2 * t3 + 3 * t2) * v(c) +
            (t3 - t2) * h * mc
          );
        };
        const raw = [1, 2, 3, 4].map((k) => {
          let a = Array.from({ length: n + 1 }, (_, i) => cr(k, mix(y0, y1, i / n)));
          for (let pass = 0; pass < (o.soften ?? 10); pass++)
            a = a.map((v, i) => (i && i < n ? (a[i - 1] + 2 * v + a[i + 1]) / 4 : v));
          return a;
        });
        const h = (y1 - y0) / n;
        for (let i = 0; i <= n; i++) {
          // W, dW, zc, dzc, W/Db, d, W/Df, d
          const W = raw[0][i],
            j = i * 8,
            e = 1e-4;
          T[j] = W;
          T[j + 2] = raw[2][i];
          T[j + 4] = (W + e) / (raw[1][i] + e);
          T[j + 6] = (W + e) / (raw[3][i] + e);
        }
        for (const e of [2, 4, 6])
          for (let i = 0; i < 3; i++) {
            T[i * 8 + e] = T[3 * 8 + e];
            T[(n - i) * 8 + e] = T[(n - 3) * 8 + e];
          }
        for (let e = 0; e < 8; e += 2)
          for (let i = 0; i <= n; i++) {
            const a = Math.max(0, i - 1),
              b = Math.min(n, i + 1);
            T[i * 8 + e + 1] = (T[b * 8 + e] - T[a * 8 + e]) / ((b - a) * h);
          }
        // True distances on a coarse lattice, measured to points on the skin: right far away, where the fine
        // formula (exact at the skin) is not.
        const key = JSON.stringify(rows),
          R = Math.max(
            ...rows.map((r) =>
              hyp(Math.max(r[1], Math.abs(r[2]), Math.abs(r[4])), r[0] - (y0 + y1) / 2, 0)
            )
          );
        let far = FAR.get(key);
        if (!far) {
          const pts = [],
            q = 0.34,
            pad = 1.2,
            wx = Math.max(...rows.map((r) => r[1])) + pad,
            za = Math.min(...rows.map((r) => r[2])) - pad,
            zc = Math.max(...rows.map((r) => r[4])) + pad;
          for (let i = 0; i <= n; i += 5) {
            const j = i * 8,
              w = Math.sqrt(Math.max(0, T[j])),
              db = Math.sqrt(Math.max(0, T[j] / Math.max(1e-6, T[j + 4]))),
              df = Math.sqrt(Math.max(0, T[j] / Math.max(1e-6, T[j + 6]))),
              y = mix(y0, y1, i / n);
            for (let a = 0; a <= 20; a++) {
              const t = (a * Math.PI) / 20 - Math.PI / 2,
                s = Math.sin(t);
              pts.push(w * Math.cos(t), y, T[j + 2] + s * (s < 0 ? db : df));
            }
          }
          const nx = Math.ceil(wx / q) + 1,
            ny = Math.ceil((y1 - y0 + 2 * pad) / q) + 1,
            nz = Math.ceil((zc - za) / q) + 1,
            V = new Float32Array(nx * ny * nz);
          for (let k = 0; k < nz; k++)
            for (let j = 0; j < ny; j++)
              for (let i = 0; i < nx; i++) {
                const x = i * q,
                  y = y0 - pad + j * q,
                  z = za + k * q;
                let best = 1e9;
                for (let e = 0; e < pts.length; e += 3) {
                  const a = pts[e] - x,
                    b = pts[e + 1] - y,
                    c = pts[e + 2] - z,
                    d = a * a + b * b + c * c;
                  if (d < best) best = d;
                }
                const u = clamp01((y - y0) / (y1 - y0)) * n,
                  h = Math.min(n - 1, Math.floor(u)),
                  v = z - T[h * 8 + 2],
                  inside =
                    y > y0 && y < y1 && x * x + v * v * T[h * 8 + (v < 0 ? 4 : 6)] < T[h * 8];
                V[(k * ny + j) * nx + i] = inside ? -Math.sqrt(best) : Math.sqrt(best);
              }
          FAR.set(key, (far = { V, nx, ny, nz, q, y: y0 - pad, z: za }));
        }
        T.far = far;
        tables.push(T);
        return add(LOFT, f, mat, o.k, o.cut, [tables.length - 1, y0, y1, n / (y1 - y0), R], R);
      },
      box: (f, mat, half, round = 0.1, o = {}) =>
        add(BOX, f, mat, o.k, o.cut, [half[0] - round, half[1] - round, half[2] - round, round]),
      /** A cone or cylinder about y from -h to h, radius a at the bottom and b at the top. */
      cone: (f, mat, h, a, b, round = 0.05, o = {}) =>
        add(CONE, f, mat, o.k, o.cut, [
          h - round,
          Math.max(0, a - round),
          Math.max(0, b - round),
          round,
          o.hollow || 0,
        ]),
      ring: (f, mat, R, r, o = {}) => add(RING, f, mat, o.k, o.cut, [R, r, o.squash || 1]),
      /** A flat outline [[x, y], …] given thickness along z, with rounded edges. */
      extrude(f, mat, pts, half, round = 0.05, o = {}) {
        const R = Math.max(...pts.map((p) => Math.hypot(p[0], p[1])));
        polys.push(Float64Array.from(pts.flat()));
        return add(EXTR, f, mat, o.k, o.cut, [
          polys.length - 1,
          half - round,
          round,
          R,
          o.dome || 0,
        ]);
      },
      /** An eyelid: a shell round an eyeball kept on one side of a tilted plane. */
      lid: (f, mat, r, thick, cut, o = {}) => add(LID, f, mat, o.k, o.cut, [r, thick, cut]),
      half: (f, o = {}) => add(HALF, f, 0, o.k, true, []),
    };
    return m;
  }

  // ── distance ─────────────────────────────────────────────────────────────────
  let A = null,
    TAB = null,
    POLY = null; // the shapes being drawn
  let lastK = 0; // blend radius of the last shape measured
  let casting = false; // true while light is being traced
  let quick = true; // near enough will do for shapes far away
  function dist(i, px, py, pz) {
    const o = i * S,
      a = A,
      X = px - a[o + 1],
      Y = py - a[o + 2],
      Z = pz - a[o + 3];
    lastK = a[o + 24];
    const type = a[o];
    if (type === BEZ) {
      const bx = a[o + 13],
        by = a[o + 14],
        bz = a[o + 15],
        cx = a[o + 16],
        cy = a[o + 17],
        cz = a[o + 18],
        r0 = a[o + 19],
        r1 = a[o + 20],
        r2 = a[o + 21];
      const l = cx * cx + cy * cy + cz * cz;
      let t = l > 0 ? (X * cx + Y * cy + Z * cz) / l : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = cx - 2 * bx,
        ey = cy - 2 * by,
        ez = cz - 2 * bz,
        er = r2 - 2 * r1 + r0,
        dr = r1 - r0;
      let qx,
        qy,
        qz,
        q = 0;
      for (let j = 0; ; j++) {
        qx = (2 * bx + ex * t) * t - X;
        qy = (2 * by + ey * t) * t - Y;
        qz = (2 * bz + ez * t) * t - Z;
        q = Math.sqrt(qx * qx + qy * qy + qz * qz);
        if (j === 2) break;
        if (quick && j === 0 && q > 2.5 + r1) break; // far off: near enough
        // Where the skin is nearest, not the bone: on a taper that is a little towards the thick end.
        const dx = 2 * (bx + ex * t),
          dy = 2 * (by + ey * t),
          dz = 2 * (bz + ez * t),
          g = qx * dx + qy * dy + qz * dz - 2 * (dr + er * t) * q;
        let h = dx * dx + dy * dy + dz * dz;
        const h2 = h + 2 * (qx * ex + qy * ey + qz * ez) - 0.3 * h;
        h = 0.3 * h + (h2 < 0 ? -h2 : h2); // never a wild step, and never a sudden change of step
        t -= g / (h + 1e-9);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
      }
      lastK += (a[o + 22] - lastK) * t;
      return q - (r0 + (2 * dr + er * t) * t);
    }
    const x = a[o + 4] * X + a[o + 5] * Y + a[o + 6] * Z,
      y = a[o + 7] * X + a[o + 8] * Y + a[o + 9] * Z,
      z = a[o + 10] * X + a[o + 11] * Y + a[o + 12] * Z;
    if (type === ELL) {
      const rx = a[o + 13],
        ry = a[o + 14],
        rz = a[o + 15];
      if (rx === ry && rx === rz) return Math.sqrt(x * x + y * y + z * z) - rx;
      const ux = x / rx,
        uy = y / ry,
        uz = z / rz,
        k0 = Math.sqrt(ux * ux + uy * uy + uz * uz),
        vx = ux / rx,
        vy = uy / ry,
        vz = uz / rz,
        k1 = Math.sqrt(vx * vx + vy * vy + vz * vz);
      return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
    }
    if (type === LOFT) {
      const T = TAB[a[o + 13]],
        F = T.far,
        V = F.V,
        nx = F.nx,
        ny = F.ny;
      let ux = (x < 0 ? -x : x) / F.q,
        uy = (y - F.y) / F.q,
        uz = (z - F.z) / F.q,
        off = 0;
      const mx = nx - 1.001,
        my = ny - 1.001,
        mz = F.nz - 1.001;
      if (ux > mx) {
        off += (ux - mx) * (ux - mx);
        ux = mx;
      }
      if (uy < 0) {
        off += uy * uy;
        uy = 0;
      } else if (uy > my) {
        off += (uy - my) * (uy - my);
        uy = my;
      }
      if (uz < 0) {
        off += uz * uz;
        uz = 0;
      } else if (uz > mz) {
        off += (uz - mz) * (uz - mz);
        uz = mz;
      }
      const ix = ux | 0,
        iy = uy | 0,
        iz = uz | 0,
        fx = ux - ix,
        fy = uy - iy,
        fz = uz - iz,
        c = (iz * ny + iy) * nx + ix,
        e2 = nx * ny;
      const f0 =
          (V[c] * (1 - fx) + V[c + 1] * fx) * (1 - fy) +
          (V[c + nx] * (1 - fx) + V[c + nx + 1] * fx) * fy,
        f1 =
          (V[c + e2] * (1 - fx) + V[c + e2 + 1] * fx) * (1 - fy) +
          (V[c + e2 + nx] * (1 - fx) + V[c + e2 + nx + 1] * fx) * fy,
        far = f0 * (1 - fz) + f1 * fz;
      if (off > 0) return Math.max(far, Math.sqrt(off) * F.q) * 0.95;
      if (far > 0.76 || far < -1.1) return far;
      const n = 256,
        y0 = a[o + 14];
      let q = (y - y0) * a[o + 16],
        over = 0;
      if (q < 0) {
        over = q;
        q = 0;
      } else if (q > n) {
        over = q - n;
        q = n;
      }
      const i = q >= n ? n - 1 : q | 0,
        s = q - i,
        j = i * 8,
        r = 1 - s,
        dy = over / a[o + 16];
      const c1 = (r * s) / a[o + 16]; // cubic between rows, so light runs over them without a ripple
      const dW = T[j + 1] * r + T[j + 9] * s,
        W = T[j] * r + T[j + 8] * s + 0.5 * (T[j + 1] - T[j + 9]) * c1 + dW * dy,
        zc = T[j + 2] * r + T[j + 10] * s + 0.5 * (T[j + 3] - T[j + 11]) * c1,
        dzc = T[j + 3] * r + T[j + 11] * s;
      const v = z - zc,
        e = v < 0 ? 4 : 6,
        R = T[j + e] * r + T[j + 8 + e] * s + 0.5 * (T[j + e + 1] - T[j + 9 + e]) * c1,
        dR = T[j + e + 1] * r + T[j + 9 + e] * s;
      const H = x * x + v * v * R - W,
        gx = 2 * x,
        gz = 2 * v * R,
        gy = v * v * dR - gz * dzc - dW,
        g = Math.sqrt(gx * gx + gy * gy + gz * gz),
        disc = g * g - 4 * H;
      let d = (2 * H) / (g + Math.sqrt(disc > 0 ? disc : 0) + 1e-6);
      d = d < far - 0.3 ? far - 0.3 : d > far + 0.3 ? far + 0.3 : d;
      if (over) {
        const up = dy < 0 ? -dy : dy;
        if (d < up) d = up;
      }
      const u = far > 0 ? (far - 0.36) / 0.4 : (-far - 0.45) / 0.65;
      return u <= 0 ? d : d + (far - d) * u;
    }
    if (type === BOX) {
      const ax = (x < 0 ? -x : x) - a[o + 13],
        ay = (y < 0 ? -y : y) - a[o + 14],
        az = (z < 0 ? -z : z) - a[o + 15],
        ox = ax > 0 ? ax : 0,
        oy = ay > 0 ? ay : 0,
        oz = az > 0 ? az : 0,
        m = Math.max(ax, ay, az);
      return Math.sqrt(ox * ox + oy * oy + oz * oz) + (m < 0 ? m : 0) - a[o + 16];
    }
    if (type === CONE) {
      const h = a[o + 13],
        r1 = a[o + 14],
        r2 = a[o + 15],
        hollow = a[o + 17];
      let q = Math.sqrt(x * x + z * z);
      if (hollow) {
        // a wall of the given half thickness
        const t = clamp01((y + h) / (2 * h)),
          k = (r2 - r1) / (2 * h),
          w = (q - (r1 + (r2 - r1) * t)) / Math.sqrt(1 + k * k),
          e = Math.abs(y) - h,
          ww = Math.abs(w) - hollow;
        return (
          Math.sqrt((ww > 0 ? ww * ww : 0) + (e > 0 ? e * e : 0)) +
          Math.min(0, Math.max(ww, e)) -
          a[o + 16]
        );
      }
      const k1x = r2,
        k1y = h,
        k2x = r2 - r1,
        k2y = 2 * h,
        cax = q - Math.min(q, y < 0 ? r1 : r2),
        cay = Math.abs(y) - h;
      const t = clamp01(((k1x - q) * k2x + (k1y - y) * k2y) / (k2x * k2x + k2y * k2y)),
        cbx = q - k1x + k2x * t,
        cby = y - k1y + k2y * t,
        s = cbx < 0 && cay < 0 ? -1 : 1;
      return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - a[o + 16];
    }
    if (type === RING) {
      const q = Math.sqrt(x * x + y * y) - a[o + 13],
        w = z / a[o + 15];
      return Math.sqrt(q * q + w * w) - a[o + 14];
    }
    if (type === EXTR) {
      const V = POLY[a[o + 13]],
        n = V.length,
        R = a[o + 16],
        far = Math.sqrt(x * x + y * y) - R,
        dome = a[o + 17];
      const wz = Math.abs(z) - a[o + 14] + (dome ? (dome * (x * x + y * y)) / (R * R) : 0);
      let d;
      if (far > 0.6) d = far;
      else {
        let best = 1e9,
          s = 1;
        for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
          const ex = V[j] - V[i],
            ey = V[j + 1] - V[i + 1],
            wx = x - V[i],
            wy = y - V[i + 1],
            t = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey)),
            bx = wx - ex * t,
            by = wy - ey * t,
            q = bx * bx + by * by;
          if (q < best) best = q;
          const c1 = y >= V[i + 1],
            c2 = y < V[j + 1],
            c3 = ex * wy > ey * wx;
          if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
        }
        d = s * Math.sqrt(best) + a[o + 15];
      }
      const ox = d > 0 ? d : 0,
        oz = wz > 0 ? wz : 0;
      return Math.sqrt(ox * ox + oz * oz) + Math.min(0, Math.max(d, wz)) - a[o + 15];
    }
    if (type === LID) {
      const r = Math.sqrt(x * x + y * y + z * z),
        shell = Math.abs(r - a[o + 13]) - a[o + 14],
        cut = a[o + 15] - y,
        e = 0.05,
        q = Math.max(shell, cut),
        h = Math.max(e - Math.abs(shell - cut), 0);
      return q + (h * h) / (4 * e);
    }
    return y; // HALF: everything below the plane
  }
  /** Union the listed shapes in order: smooth inside a solid, crisp between solids. Sets `hit` to the shape nearest the surface. */
  let hit = -1,
    only = -1; // a solid to measure on its own, or -1 for them all
  /** Nothing further than `cap` is of interest, so nothing further is measured. */
  function field(L, a0, a1, px, py, pz, cap) {
    let best = cap,
      bi = -1,
      d = cap,
      di = -1,
      g = -1,
      n = a0;
    while (n < a1) {
      let i = L[n++],
        o = i * S;
      if (casting && A[o + 35]) continue; // hair is too fine to throw a shadow
      if (only >= 0 && A[o + 26] !== only) continue;
      if (A[o + 26] !== g) {
        if (d < best) {
          best = d;
          bi = di;
        }
        d = cap;
        di = -1;
        g = A[o + 26];
      }
      const link = A[o + 29],
        cut = A[o + 25];
      let e = 1e9,
        k = A[o + 24];
      // A shape whose bounding ball is too far to change the answer is not measured.
      const far = cut
        ? di < 0
          ? -1e9
          : k - d
        : d + (di < 0 ? Math.max(link ? 1 : 0, A[o + 34]) : link ? 1 : k);
      let X = px - A[o + 30],
        Y = py - A[o + 31],
        Z = pz - A[o + 32],
        q = far + A[o + 33];
      if (q > 0 && X * X + Y * Y + Z * Z < q * q) {
        e = dist(i, px, py, pz);
        k = lastK;
      }
      if (link)
        while (n < a1 && A[L[n] * S + 29] === link) {
          // the pieces of one tube are one shape
          const j = L[n++],
            p = j * S;
          q = (e < far ? e + 0.25 : far) + A[p + 33];
          if (q <= 0) continue;
          X = px - A[p + 30];
          Y = py - A[p + 31];
          Z = pz - A[p + 32];
          if (X * X + Y * Y + Z * Z >= q * q) continue;
          const w = dist(j, px, py, pz);
          if (e > 1e8) {
            e = w;
            k = lastK;
            i = j;
            continue;
          }
          const t = clamp01(0.5 + (e - w) * 2);
          k += (lastK - k) * t;
          if (w < e) {
            e = w;
            i = j;
          } // softness runs over from piece to piece
        }
      if (e > 1e8) continue;
      if (di < 0) {
        if (!cut) {
          d = e;
          di = i;
        }
        continue;
      }
      if (cut) {
        const c = -e;
        let h = 0;
        if (k > 0) {
          h = k - (d > c ? d - c : c - d);
          h = h > 0 ? h / k : 0;
        }
        if (c > d) {
          d = c;
          di = i;
        }
        d += h * h * k * 0.25;
      } else {
        let h = 0;
        if (k > 0) {
          h = k - (d > e ? d - e : e - d);
          h = h > 0 ? h / k : 0;
        }
        if (e < d) {
          d = e;
          di = i;
        }
        d -= h * h * k * 0.25;
      }
    }
    if (d < best) {
      best = d;
      bi = di;
    }
    hit = bi;
    return best;
  }

  // ── a grid that knows which shapes are near ──────────────────────────────────
  const soft = (i) => Math.max(A[i * S + 24], A[i * S] === BEZ ? A[i * S + 22] : 0);
  function compile(m) {
    quick = false;
    const g = sort(m);
    quick = true;
    return g;
  }
  function sort(m) {
    const n = m.list.length;
    A = new Float64Array(n * S);
    m.list.forEach((a, i) => A.set(a, i * S));
    TAB = m.tables;
    POLY = m.polys;
    // world bounds, by sampling each shape's reach
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9],
      B = [];
    for (let i = 0; i < n; i++) {
      const o = i * S,
        t = A[o];
      let c = [A[o + 1], A[o + 2], A[o + 3]],
        r;
      if (t === HALF) {
        B.push(null);
        A[o + 33] = m.list[i][33] = 1e6;
        continue;
      }
      if (t === ELL) r = Math.max(A[o + 13], A[o + 14], A[o + 15]);
      else if (t === BEZ) {
        const b = [A[o + 13], A[o + 14], A[o + 15]],
          e = [A[o + 16], A[o + 17], A[o + 18]];
        const q = [(b[0] + e[0]) / 3, (b[1] + e[1]) / 3, (b[2] + e[2]) / 3];
        r =
          Math.max(
            hyp(...q),
            hyp(b[0] - q[0], b[1] - q[1], b[2] - q[2]),
            hyp(e[0] - q[0], e[1] - q[1], e[2] - q[2])
          ) + Math.max(A[o + 19], A[o + 20], A[o + 21]);
        c = [c[0] + q[0], c[1] + q[1], c[2] + q[2]];
      } else if (t === LOFT) {
        const y = (A[o + 14] + A[o + 15]) / 2;
        r = A[o + 28] + 0.2;
        c = [c[0] + A[o + 7] * y, c[1] + A[o + 8] * y, c[2] + A[o + 9] * y];
      } else if (t === BOX) r = hyp(A[o + 13], A[o + 14], A[o + 15]) + A[o + 16];
      else if (t === CONE)
        r = hyp(A[o + 13], Math.max(A[o + 14], A[o + 15]) + A[o + 17], 0) + A[o + 16];
      else if (t === RING) r = A[o + 13] + A[o + 14];
      else if (t === EXTR) r = hyp(A[o + 16], A[o + 14] + A[o + 15], 0);
      else r = A[o + 13] + A[o + 14];
      B.push([...c, r]);
      for (let j = 0; j < 4; j++) A[o + 30 + j] = m.list[i][30 + j] = j < 3 ? c[j] : r;
      if (!A[o + 25])
        for (let j = 0; j < 3; j++) {
          lo[j] = Math.min(lo[j], c[j] - r);
          hi[j] = Math.max(hi[j], c[j] + r);
        }
    }
    // Room for a soft join to swell past its shapes, and for the light to feel its way out from the skin.
    for (let j = 0; j < 3; j++) {
      lo[j] -= 0.55;
      hi[j] += 0.55;
    }
    // How far off each shape can still be felt: by its own softness, or by that of a later shape blending into it.
    for (let i = 0; i < n; i++) {
      const o = i * S;
      let k = soft(i);
      if (B[i] && !A[o + 25])
        for (let j = i + 1; j < n; j++) {
          const q = soft(j);
          if (
            q > k &&
            B[j] &&
            A[j * S + 26] === A[o + 26] &&
            hyp(B[i][0] - B[j][0], B[i][1] - B[j][1], B[i][2] - B[j][2]) < B[i][3] + B[j][3] + q
          )
            k = q;
        }
      A[o + 34] = m.list[i][34] = k;
    }
    const cell = 0.34,
      big = 4,
      nx = Math.ceil((hi[0] - lo[0]) / cell / big) * big,
      ny = Math.ceil((hi[1] - lo[1]) / cell / big) * big,
      nz = Math.ceil((hi[2] - lo[2]) / cell / big) * big;
    const from = new Int32Array(nx * ny * nz),
      to = new Int32Array(nx * ny * nz),
      gap = new Float32Array(nx * ny * nz),
      list = [];
    const near = (ids, x, y, z, half, out) => {
      // shapes that can matter inside a box, and how far the rest are
      let least = 1e9;
      const slack = half * 1.7321;
      for (const i of ids) {
        const b = B[i],
          k = A[i * S + 34];
        let d = b ? hyp(x - b[0], y - b[1], z - b[2]) - b[3] : -1e9;
        if (d <= slack + BAND + k)
          d = Math.max(d, A[i * S] === ELL ? dist(i, x, y, z) * 0.6 : dist(i, x, y, z) - 0.15);
        if (d <= slack + BAND + k) out.push(i);
        else if (!A[i * S + 25]) least = Math.min(least, d - slack - k);
      }
      return least;
    };
    const all = Array.from({ length: n }, (_, i) => i);
    for (let bz = 0; bz < nz; bz += big)
      for (let by = 0; by < ny; by += big)
        for (let bx = 0; bx < nx; bx += big) {
          const mine = [],
            h = (cell * big) / 2;
          const rest = near(
            all,
            lo[0] + bx * cell + h,
            lo[1] + by * cell + h,
            lo[2] + bz * cell + h,
            h,
            mine
          );
          const solidHere = mine.some((i) => !A[i * S + 25]);
          for (let z = bz; z < bz + big; z++)
            for (let y = by; y < by + big; y++)
              for (let x = bx; x < bx + big; x++) {
                const id = (z * ny + y) * nx + x;
                from[id] = list.length;
                if (solidHere) {
                  const some = [],
                    g = Math.min(
                      rest,
                      near(
                        mine,
                        lo[0] + (x + 0.5) * cell,
                        lo[1] + (y + 0.5) * cell,
                        lo[2] + (z + 0.5) * cell,
                        cell / 2,
                        some
                      )
                    );
                  if (some.some((i) => !A[i * S + 25])) for (const i of some) list.push(i);
                  gap[id] = Math.max(0.02, Math.min(g, 1e4));
                } else gap[id] = Math.max(0.02, Math.min(rest, 1e6));
                to[id] = list.length;
              }
        }
    // Coarser lists that reach further, for soft light over a wide area.
    const wc = 1.6,
      REACH = 1.5,
      wx = Math.ceil((hi[0] - lo[0] + 6) / wc),
      wy = Math.ceil((hi[1] - lo[1] + 6) / wc),
      wz = Math.ceil((hi[2] - lo[2] + 6) / wc),
      wide = new Array(wx * wy * wz),
      w0 = lo.map((v) => v - 3);
    for (let z = 0; z < wz; z++)
      for (let y = 0; y < wy; y++)
        for (let x = 0; x < wx; x++) {
          const cx = w0[0] + (x + 0.5) * wc,
            cy = w0[1] + (y + 0.5) * wc,
            cz = w0[2] + (z + 0.5) * wc,
            some = [],
            slack = wc * 0.866;
          for (const i of all) {
            const b = B[i];
            if (A[i * S + 25] || !b) continue;
            let d = hyp(cx - b[0], cy - b[1], cz - b[2]) - b[3];
            if (d < slack + REACH)
              d = Math.max(d, dist(i, cx, cy, cz) * (A[i * S] === ELL ? 0.6 : 0.95) - 0.1);
            if (d < slack + REACH) some.push(i);
          }
          wide[(z * wy + y) * wx + x] = Int32Array.from(some);
        }
    return {
      n,
      lo,
      hi,
      cell,
      nx,
      ny,
      nz,
      from,
      to,
      gap,
      list: Int32Array.from(list),
      all: Int32Array.from(all),
      B,
      wide(x, y, z) {
        const i = Math.floor((x - w0[0]) / wc),
          j = Math.floor((y - w0[1]) / wc),
          k = Math.floor((z - w0[2]) / wc);
        if (i < 0 || j < 0 || k < 0 || i >= wx || j >= wy || k >= wz) return REACH;
        const L = wide[(k * wy + j) * wx + i];
        if (!L.length) return REACH;
        return field(L, 0, L.length, x, y, z, REACH);
      },
    };
  }
  let G = null;
  /** Distance to the nearest surface anywhere (a safe under-estimate when nothing is close). */
  function map(x, y, z) {
    const c = G.cell,
      i = Math.floor((x - G.lo[0]) / c),
      j = Math.floor((y - G.lo[1]) / c),
      k = Math.floor((z - G.lo[2]) / c);
    if (i < 0 || j < 0 || k < 0 || i >= G.nx || j >= G.ny || k >= G.nz) {
      const dx = Math.max(G.lo[0] - x, 0, x - G.hi[0]),
        dy = Math.max(G.lo[1] - y, 0, y - G.hi[1]),
        dz = Math.max(G.lo[2] - z, 0, z - G.hi[2]);
      hit = -1;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.05;
    }
    const id = (k * G.ny + j) * G.nx + i,
      a = G.from[id],
      b = G.to[id],
      g = G.gap[id];
    if (a === b) {
      hit = -1;
      return g;
    }
    return field(G.list, a, b, x, y, z, g);
  }
  /** Distance over every shape, for posing: no grid needed. */
  function probe(m, test) {
    const n = m.list.length,
      B = new Float64Array(n * S);
    m.list.forEach((a, i) => {
      B.set(a, i * S);
      B[i * S + 33] = 1e6;
    });
    const L = Int32Array.from(Array.from({ length: n }, (_, i) => i)),
      T = m.tables,
      P = m.polys;
    return test((x, y, z) => {
      const a = A,
        t = TAB,
        p = POLY;
      A = B;
      TAB = T;
      POLY = P;
      const d = field(L, 0, n, x, y, z, 1e9);
      A = a;
      TAB = t;
      POLY = p;
      return d;
    });
  }
  return {
    model,
    compile,
    frame,
    aim,
    at,
    dir,
    into,
    unit,
    cross,
    hyp,
    mix,
    clamp01,
    step01,
    WORLD,
    probe,
    S,
    use(g, m) {
      G = g;
      A = new Float64Array(m.list.length * S);
      m.list.forEach((a, i) => A.set(a, i * S));
      TAB = m.tables;
      POLY = m.polys;
    },
    map,
    field,
    dist,
    cast: (on) => {
      casting = on;
    },
    alone: (i) => {
      only = i < 0 ? -1 : A[i * S + 26];
    },
    get hit() {
      return hit;
    },
    prop: (i, k) => A[i * S + k],
  };
})();
// === /lolly:shared sculpt ===

// === lolly:shared sculpt-studio - canonical source; edit here and run pnpm run sync:shared ===
// ── light, shade and pixels ──────────────────────────────────────────────────
const Studio = (() => {
  const { hyp, clamp01, step01, mix, unit } = Sculpt;
  const map = Sculpt.map;
  const lin = (hex) =>
    [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
  const OUT = new Uint8ClampedArray(4097);
  for (let i = 0; i <= 4096; i++) {
    const c = i / 4096;
    OUT[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
  }
  const LIGHTS = {
    //        key from (right, up, front)   key   sky   fill  rim   shadow
    studio: {
      key: [-0.55, 0.78, 0.62],
      k: 0.74,
      sky: 0.5,
      fill: 0.12,
      rim: 0.34,
      dark: 1,
      warm: [1.03, 1, 0.95],
    },
    soft: {
      key: [-0.3, 0.9, 0.55],
      k: 0.44,
      sky: 0.72,
      fill: 0.12,
      rim: 0.16,
      dark: 0.7,
      warm: [1.01, 1, 0.98],
    },
    drama: {
      key: [-0.92, 0.5, 0.2],
      k: 1.0,
      sky: 0.29,
      fill: 0.09,
      rim: 0.85,
      dark: 1,
      warm: [1.06, 1, 0.9],
    },
  };
  // Keep the key on the face and the rim behind the head, including in the live mesh.
  LIGHTS.dramaRight = {
    ...LIGHTS.drama,
    key: [0.92, 0.5, 0.2],
    filler: [-0.9, 0.15, 0.5],
    behind: [-0.75, 0.55, -0.75],
    strip: [-0.86, 0.35, -0.12],
  };
  const PACE = 0.92;
  const FAR = 55; // a long lens: a little perspective, no distortion

  function camera(o) {
    // `flip` is the same picture in a mirror: the world is mirrored and so is the way round it.
    const m = o.flip ? -1 : 1,
      y = (o.yaw * m * Math.PI) / 180,
      p = (o.pitch * Math.PI) / 180,
      cy = Math.cos(y),
      sy = Math.sin(y),
      cp = Math.cos(p),
      sp = Math.sin(p);
    const R = [cy * m, 0, sy],
      U = [sy * sp * m, cp, -cy * sp],
      D = [-sy * cp * m, sp, cy * cp],
      C = o.at;
    return {
      R,
      U,
      D,
      C,
      m,
      F: [-sy * m, 0, cy],
      /** A world point in picture units: right, up, and nearness. */
      see(q) {
        const x = q[0] - C[0] * m,
          yy = q[1] - C[1],
          z = q[2] - C[2],
          d = x * D[0] + yy * D[1] + z * D[2],
          k = FAR / (FAR - d);
        return [(x * R[0] + yy * R[1] + z * R[2]) * k, (x * U[0] + yy * U[1] + z * U[2]) * k, d];
      },
    };
  }

  /**
   * Draw a compiled model. `win` is the part of the picture wanted, in units: { x, y (top), w, h }, and
   * `px` the pixels per unit. `pace` is awaited now and then so a page stays alive; it answers false to stop.
   */
  async function render(g, m, mats, cam, win, px, o) {
    const W = Math.max(1, Math.round(win.w * px)),
      H = Math.max(1, Math.round(win.h * px)),
      n = W * H,
      rgba = new Uint8ClampedArray(n * 4),
      L = LIGHTS[o.light] || LIGHTS.studio,
      foot = 1 / px;
    const use = () => Sculpt.use(g, m);
    use();
    const { R, U, D, F } = cam,
      C = [cam.C[0] * cam.m, cam.C[1], cam.C[2]];
    const aim = (v) => unit([v[0] * R[0] + v[2] * F[0], v[1], v[0] * R[2] + v[2] * F[2]]);
    const K = aim(L.key),
      fillL = aim(L.filler || [0.9, 0.15, 0.5]),
      rimL = aim(L.behind || [0.75, 0.55, -0.75]);
    const ku = unit(Sculpt.cross([0, 1, 0], K)),
      kv = Sculpt.cross(K, ku),
      ru = aim(L.strip || [0.86, 0.35, -0.12]);
    const O = [C[0] + D[0] * FAR, C[1] + D[1] * FAR, C[2] + D[2] * FAR];
    const { lo, hi } = g,
      id = new Int32Array(n).fill(-1),
      zb = new Float32Array(n),
      nb = new Float32Array(n * 3),
      rim = new Float32Array(n),
      rz = new Float32Array(n),
      ri = new Int32Array(n);
    let hx = 0,
      hy = 0,
      hz = 0,
      ht = 0,
      dx = 0,
      dy = 0,
      dz = 0,
      nx = 0,
      ny = 0,
      nz = 0;
    const col = [0, 0, 0],
      mt = { r: 0, g: 0, b: 0, gloss: 0, spec: 0, soft: 0, clear: 0, lit: 1 };

    let md = 0,
      mt0 = 0,
      mid = -1; // the last ray's brush with an edge: cover, distance, shape
    function march(sx, sy, from, spread) {
      const vx = R[0] * sx + U[0] * sy - D[0] * FAR,
        vy = R[1] * sx + U[1] * sy - D[1] * FAR,
        vz = R[2] * sx + U[2] * sy - D[2] * FAR,
        l = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz);
      dx = vx * l;
      dy = vy * l;
      dz = vz * l;
      let t0 = 0,
        t1 = 1e9,
        a,
        b;
      if (Math.abs(dx) > 1e-9) {
        a = (lo[0] - O[0]) / dx;
        b = (hi[0] - O[0]) / dx;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (Math.abs(dy) > 1e-9) {
        a = (lo[1] - O[1]) / dy;
        b = (hi[1] - O[1]) / dy;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      if (Math.abs(dz) > 1e-9) {
        a = (lo[2] - O[2]) / dz;
        b = (hi[2] - O[2]) / dz;
        t0 = Math.max(t0, Math.min(a, b));
        t1 = Math.min(t1, Math.max(a, b));
      }
      let t = Math.max(t0 + 1e-3, from || 0),
        was = 1e9,
        wasT = 0,
        wasId = -1,
        falling = false;
      const eps = Math.min(0.012, foot * 0.4),
        brush = eps + foot;
      md = 0;
      for (let s = 0; s < 1500 && t < t1; s++) {
        // a ray that skims a long flat side needs very many
        const d = map(O[0] + dx * t, O[1] + dy * t, O[2] + dz * t);
        if (spread) {
          if (d < spread * 1.25) {
            ht = t - spread * 0.4;
            return 0;
          }
          t += (d - spread) * PACE;
          continue;
        }
        const k = Sculpt.hit;
        if (d < eps && k >= 0) {
          ht = t + d;
          hx = O[0] + dx * ht;
          hy = O[1] + dy * ht;
          hz = O[2] + dz * ht;
          return k;
        }
        // A ray that brushes past an edge covers part of the pixel: how near it came is how much.
        if (d > was) {
          if (falling && was < brush && !md) {
            md = 1 - (was - eps) / foot;
            mt0 = wasT;
            mid = wasId;
          }
          falling = false;
        } else falling = true;
        was = d;
        wasT = t;
        wasId = k;
        t += d < 0.014 ? 0.012 : d * PACE;
      }
      return -1;
    }
    /** How far every ray of a block can travel before it could touch anything; Infinity when none can. */
    function block(sx, sy, half) {
      const spread = half * 1.05;
      let t = -1;
      const r = march(sx, sy, 0, spread);
      return r === -1 ? Infinity : ht;
    }
    /** The way shape k faces, read from its own solid so a neighbour that touches cannot bend the answer. */
    function normal(e, k) {
      Sculpt.alone(k);
      const a = map(hx + e, hy - e, hz - e),
        b = map(hx - e, hy - e, hz + e),
        c = map(hx - e, hy + e, hz - e),
        d = map(hx + e, hy + e, hz + e);
      nx = a - b - c + d;
      ny = -a - b + c + d;
      nz = -a + b - c + d;
      const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= l;
      ny *= l;
      nz *= l;
      Sculpt.alone(-1);
    }
    const NEAR = 0.36;
    function shadow(x, y, z, ax, ay, az, k, far, face) {
      // A surface that leans away from the light must not count as its own shadow.
      const own = Math.max(0.04, Math.min(face, 1 / k));
      let res = 1,
        t = 0.1,
        was = 1e9;
      for (let s = 0; s < 70 && t < far; s++) {
        const d = map(x + ax * t, y + ay * t, z + az * t);
        if (Sculpt.hit >= 0) {
          // the closest the ray came between this step and the last
          const h = (d * d) / (2 * was),
            e = d < 0 ? 0 : Math.sqrt(Math.max(0, d * d - h * h)),
            q = Math.max(e / (Math.max(0.02, t - h) * own), step01(0, NEAR, d));
          if (q < res) res = q;
          if (res < 0.01) return 0;
        }
        was = d;
        t += Math.max(0.035, Math.min(d * 0.7, 0.5));
      }
      // Skin that has turned its back on the light is in its own shade, however clear the way looks.
      return res * res * (3 - 2 * res) * step01(-0.25, 0.03, face);
    }
    function hollow(x, y, z, ax, ay, az) {
      // ambient light kept out by what is near
      let o = 0,
        w = 1;
      for (let h = 0.07; h < 0.38; h += 0.1) {
        const d = map(x + ax * h, y + ay * h, z + az * h);
        o += Math.max(0, h - d) * w;
        w *= 0.82;
      }
      return o;
    }
    function wide(x, y, z, ax, ay, az) {
      // the same, further out, on the coarse lists
      let o = 0;
      const a1 = g.wide(x + ax * 0.95, y + ay * 0.95, z + az * 0.95),
        a2 = g.wide(x + ax * 1.45, y + ay * 1.45, z + az * 1.45);
      o += Math.max(0, 0.95 - a1) * 0.42 + Math.max(0, 1.45 - a2) * 0.24;
      return o;
    }
    function env(x, y, z, soft) {
      // what a glossy surface sees: a big soft box, a tall strip and a pale room
      const e = 0.03 + soft * 0.9;
      let v = 0;
      const kd = x * K[0] + y * K[1] + z * K[2];
      if (kd > 0.05) {
        const u = Math.abs((x * ku[0] + y * ku[1] + z * ku[2]) / kd),
          w = Math.abs((x * kv[0] + y * kv[1] + z * kv[2]) / kd);
        v +=
          (2.6 *
            (1 - step01(0.42 - e * 0.4, 0.42 + e, u)) *
            (1 - step01(0.34 - e * 0.4, 0.34 + e, w))) /
          (1 + soft * 3);
      }
      const s = x * ru[0] + y * ru[1] + z * ru[2];
      v += 0.7 * step01(0.93 - e * 0.5, 0.985, s);
      return v + 0.1 + 0.16 * clamp01(0.5 + 0.6 * y);
    }
    let gSh = 1,
      gOcc = 1;
    /** Shadow and ambient light at the current point, written to gSh and gOcc. */
    function gather() {
      const kd = nx * K[0] + ny * K[1] + nz * K[2],
        ox = hx + nx * 0.03,
        oy = hy + ny * 0.03,
        oz = hz + nz * 0.03;
      Sculpt.cast(true);
      gSh = kd > -0.25 ? shadow(ox, oy, oz, K[0], K[1], K[2], 3.6, 9, kd) : 0;
      gOcc = Math.exp(
        -(hollow(ox, oy, oz, nx, ny, nz) * 2.1 + wide(ox, oy, oz, nx, ny, nz) * 0.75)
      );
      Sculpt.cast(false);
    }
    function shade(i) {
      const mi = Sculpt.prop(i, 27),
        M = mats[mi];
      mt.r = M.c[0];
      mt.g = M.c[1];
      mt.b = M.c[2];
      mt.soft = M.soft;
      mt.spec = M.spec;
      mt.skin = M.skin || 0;
      mt.lit = 1;
      mt.fill = M.fill || 0;
      mt.bump = 0;
      if (M.paint) M.paint(hx, hy, hz, nx, ny, nz, mt, foot);
      const ndv = clamp01(-(nx * dx + ny * dy + nz * dz)),
        kd = nx * K[0] + ny * K[1] + nz * K[2];
      const wrap = mt.skin ? 0.22 : 0.08,
        sh = kd > -wrap ? gSh : 0,
        occ = gOcc,
        lam = clamp01((kd + wrap) / (1 + wrap)),
        key = lam * mix(sh, 1, mt.skin ? 0.06 : 0);
      const up = 0.5 + 0.5 * ny,
        floor = clamp01(1 - hy / 6) * clamp01(-ny);
      const sky = L.sky * occ * mix(0.52, 1.12, up),
        fil =
          L.fill * occ * clamp01(0.5 + 0.5 * (nx * fillL[0] + ny * fillL[1] + nz * fillL[2])) +
          0.05 * floor * occ +
          mt.fill * mix(0.5, 1, occ);
      const e = L.k * key * 1.0,
        fres = Math.pow(1 - ndv, 4);
      // Light that has been inside the skin comes out warmer where the shade begins.
      const glow =
        mt.skin *
        (0.1 * step01(-0.35, 0.25, kd) * (1 - step01(0.2, 0.8, kd)) * (0.35 + 0.65 * sh) +
          0.05 * fres);
      const rx = dx + 2 * ndv * nx,
        ry = dy + 2 * ndv * ny,
        rz = dz + 2 * ndv * nz,
        re = env(rx, ry, rz, mt.soft),
        F0 = 0.04;
      const sp =
        mt.spec *
        (F0 + (1 - F0) * fres * (1 - mt.soft * 0.75)) *
        re *
        (0.35 + 0.65 * Math.max(sh * step01(-0.05, 0.3, kd), 0.1)) *
        mix(0.25, 1, occ * occ);
      const rim =
        L.rim *
        mt.spec *
        Math.pow(1 - ndv, 2.6) *
        clamp01(0.25 + nx * rimL[0] + ny * rimL[1] + nz * rimL[2]) *
        occ *
        0.55;
      const w = L.warm,
        q = mt.lit;
      let r = mt.r * (e * w[0] + sky * 0.97 + fil),
        gg = mt.g * (e * w[1] + sky + fil),
        b = mt.b * (e * w[2] + sky * 1.05 + fil);
      r += mt.r * glow * 1.5 + (sp + rim * 0.82) * w[0];
      gg += mt.g * glow * 0.9 + (sp + rim * 0.88);
      b += mt.b * glow * 0.55 + (sp + rim) * w[2];
      r *= q;
      gg *= q;
      b *= q;
      const top = (v) => (v < 0.72 ? v : 0.72 + 0.28 * (1 - Math.exp(-(v - 0.72) / 0.28)));
      col[0] = top(r);
      col[1] = top(gg);
      col[2] = top(b);
    }
    // The ground: how much light the character keeps from it, worked out on a coarse sheet and read smoothly.
    let sheet = null,
      sn = 0;
    const s0x = lo[0] - 3,
      s0z = lo[2] - 3,
      sw = Math.max(hi[0] - lo[0], hi[2] - lo[2]) + 6;
    const wantFloor = o.shadow && cam.D[1] > -0.02,
      whole = o.whole || win;
    function floorSheet() {
      sn = o.draft ? 44 : 64;
      let a = new Float32Array(sn * sn);
      const c = sw / (sn - 1);
      for (let j = 0; j < sn; j++)
        for (let i = 0; i < sn; i++) {
          const x = s0x + i * c,
            z = s0z + j * c;
          let near = 0;
          for (const [h, w] of [
            [0.12, 0.42],
            [0.45, 0.26],
            [0.9, 0.2],
            [1.45, 0.14],
          ])
            near += w * clamp01(1 - Math.max(0, g.wide(x, h, z)) / h);
          const over = 1 - shadow(x, 0.02, z, 0, 1, 0, 0.9, 5, 1);
          a[j * sn + i] = Math.min(0.72, 0.5 * near + 0.24 * over) * L.dark;
        }
      for (let pass = 0; pass < 3; pass++) {
        const b = a.slice();
        for (let j = 1; j < sn - 1; j++)
          for (let i = 1; i < sn - 1; i++) {
            const q = j * sn + i;
            b[q] =
              (a[q] * 4 +
                (a[q - 1] + a[q + 1] + a[q - sn] + a[q + sn]) * 2 +
                a[q - sn - 1] +
                a[q - sn + 1] +
                a[q + sn - 1] +
                a[q + sn + 1]) /
              16;
          }
        a = b;
      }
      sheet = a;
    }
    function floorAt(sx, sy) {
      const vx = R[0] * sx + U[0] * sy - D[0] * FAR,
        vy = R[1] * sx + U[1] * sy - D[1] * FAR,
        vz = R[2] * sx + U[2] * sy - D[2] * FAR;
      if (vy > -1e-4) return 0;
      const t = -O[1] / vy;
      if (t < 0) return 0;
      const x = ((O[0] + vx * t - s0x) / sw) * (sn - 1),
        z = ((O[2] + vz * t - s0z) / sw) * (sn - 1);
      if (x < 0 || z < 0 || x >= sn - 1 || z >= sn - 1) return 0;
      // It fades out before the rim of the whole picture, so no edge cuts a hard line through it. Where the canvas shows a part
      // of that picture, the shadow runs on to the edge as the figure does.
      const rim = step01(
        0,
        0.5,
        Math.min(sx - whole.x, whole.x + whole.w - sx, whole.y - sy, sy - whole.y + whole.h)
      );
      const i = Math.floor(x),
        j = Math.floor(z),
        a = x - i,
        b = z - j,
        q = j * sn + i,
        e = step01(0, 0.12, Math.min(x, z, sn - 1 - x, sn - 1 - z) / (sn - 1));
      return (
        e *
        rim *
        step01(-0.02, 0.1, cam.D[1]) *
        ((sheet[q] * (1 - a) + sheet[q + 1] * a) * (1 - b) +
          (sheet[q + sn] * (1 - a) + sheet[q + sn + 1] * a) * b)
      );
    }
    if (wantFloor) floorSheet();
    const px0 = (i) => win.x + (i + 0.5) / px,
      py0 = (j) => win.y - (j + 0.5) / px,
      lit = new Float32Array(n * 3),
      fl = wantFloor ? new Float32Array(n) : null;
    const Q = 8,
      bw = Math.ceil(W / Q),
      start = new Float32Array(bw * Math.ceil(H / Q));
    /** Follow the ray of one pixel to whatever it meets. */
    function trace(i, j) {
      const q = j * W + i,
        from = start[((j / Q) | 0) * bw + ((i / Q) | 0)],
        k = from === Infinity ? -1 : march(px0(i), py0(j), from);
      if (from !== Infinity && md > 0 && mid >= 0) {
        rim[q] = md;
        rz[q] = mt0;
        ri[q] = mid;
      }
      if (k >= 0) {
        id[q] = k;
        zb[q] = ht;
        normal(0.012, k);
        nb[q * 3] = nx;
        nb[q * 3 + 1] = ny;
        nb[q * 3 + 2] = nz;
      }
    }
    // Most of a figure is smooth, so every other pixel is followed and the ones between are read from those round
    // them. Where these disagree (another material, a turn of the skin, a step in depth, an edge) the ray is
    // followed after all. At this size nothing is thin enough to slip through between two of them.
    const skip = !o.draft && px >= 60,
      near = foot * 5;
    function between(q, a, b, c, d) {
      const k = id[a];
      if (k < 0)
        return id[b] < 0 && id[c] < 0 && id[d] < 0 && !(rim[a] || rim[b] || rim[c] || rim[d]);
      if (id[b] < 0 || id[c] < 0 || id[d] < 0 || rim[a] || rim[b] || rim[c] || rim[d]) return false;
      const za = zb[a],
        zz = zb[b],
        zc = zb[c],
        zd = zb[d];
      if (Math.max(za, zz, zc, zd) - Math.min(za, zz, zc, zd) > near) return false;
      const one = Sculpt.prop(k, 27);
      if (
        Sculpt.prop(id[b], 27) !== one ||
        Sculpt.prop(id[c], 27) !== one ||
        Sculpt.prop(id[d], 27) !== one
      )
        return false;
      a *= 3;
      b *= 3;
      c *= 3;
      d *= 3;
      const x = nb[a] + nb[b] + nb[c] + nb[d],
        y = nb[a + 1] + nb[b + 1] + nb[c + 1] + nb[d + 1],
        z = nb[a + 2] + nb[b + 2] + nb[c + 2] + nb[d + 2],
        l = Math.sqrt(x * x + y * y + z * z);
      if (l < 3.985) return false;
      id[q] = k;
      zb[q] = (za + zz + zc + zd) / 4;
      nb[q * 3] = x / l;
      nb[q * 3 + 1] = y / l;
      nb[q * 3 + 2] = z / l;
      return true;
    }
    for (let j = 0; j < H; j++) {
      if (j % Q === 0) {
        if (o.pace) {
          if ((await o.pace((0.42 * j) / H)) === false) return null;
          use();
        }
        for (let i = 0; i < bw; i++)
          start[(j / Q) * bw + i] = block(
            win.x + ((i + 0.5) * Q) / px,
            win.y - (j + Q / 2) / px,
            (Q * 0.7072) / px
          );
      }
      if (!skip) {
        for (let i = 0; i < W; i++) trace(i, j);
        continue;
      }
      if (j & 1) {
        if (j === H - 1) for (let i = 0; i < W; i++) trace(i, j);
        continue;
      }
      const r = j * W,
        up = r - W,
        top = up - W;
      for (let i = 0; i < W; i += 2) trace(i, j);
      for (let i = 1; i < W; i += 2)
        if (i === W - 1 || !between(r + i, r + i - 1, r + i + 1, r + i - 1, r + i + 1)) trace(i, j);
      if (j)
        for (let i = 0; i < W; i++) {
          if (
            i & 1
              ? i === W - 1 || !between(up + i, top + i - 1, top + i + 1, r + i - 1, r + i + 1)
              : !between(up + i, top + i, r + i, top + i, r + i)
          )
            trace(i, j - 1);
        }
    }
    if (fl)
      for (let q = 0; q < n; q++) if (id[q] < 0) fl[q] = floorAt(px0(q % W), py0((q / W) | 0));
    // Shadow and ambient light vary slowly: gather them on every few pixels and read between, never across an edge.
    const E = o.draft ? 4 : Math.max(2, Math.min(5, Math.round(px / 26))),
      ew = Math.ceil(W / E) + 1,
      eh = Math.ceil(H / E) + 1,
      eSh = new Float32Array(ew * eh).fill(-1),
      eOcc = new Float32Array(ew * eh);
    const spot = (i, j, q) => {
      // put the pen on a finished pixel
      const sx = px0(i),
        sy = py0(j),
        vx = R[0] * sx + U[0] * sy - D[0] * FAR,
        vy = R[1] * sx + U[1] * sy - D[1] * FAR,
        vz = R[2] * sx + U[2] * sy - D[2] * FAR,
        l = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz);
      dx = vx * l;
      dy = vy * l;
      dz = vz * l;
      ht = zb[q];
      hx = O[0] + dx * ht;
      hy = O[1] + dy * ht;
      hz = O[2] + dz * ht;
      nx = nb[q * 3];
      ny = nb[q * 3 + 1];
      nz = nb[q * 3 + 2];
    };
    for (let y = 0; y < eh; y++) {
      if (o.pace && (y & 1) === 0) {
        if ((await o.pace(0.42 + (0.12 * y) / eh)) === false) return null;
        use();
      }
      for (let x = 0; x < ew; x++) {
        const i = Math.min(W - 1, x * E),
          j = Math.min(H - 1, y * E),
          q = j * W + i;
        if (id[q] < 0) continue;
        spot(i, j, q);
        gather();
        eSh[y * ew + x] = gSh;
        eOcc[y * ew + x] = gOcc;
      }
    }
    // Close to where two things touch, light changes too fast for that. A finer grid is filled in there, as it is asked for.
    const S2 = 2,
      two = !o.draft && E > S2,
      fw = Math.ceil(W / S2) + 1,
      fh = two ? Math.ceil(H / S2) + 1 : 0,
      fSh = new Float32Array(fw * fh).fill(-2),
      fOcc = new Float32Array(fw * fh);
    function fine(p, q) {
      if (id[q] < 0) {
        fSh[p] = -1;
        return;
      }
      const a = hx,
        b = hy,
        c = hz,
        d = ht,
        e = dx,
        f = dy,
        g = dz,
        h = nx,
        k = ny,
        l = nz;
      spot(q % W, (q / W) | 0, q);
      gather();
      fSh[p] = gSh;
      fOcc[p] = gOcc;
      hx = a;
      hy = b;
      hz = c;
      ht = d;
      dx = e;
      dy = f;
      dz = g;
      nx = h;
      ny = k;
      nz = l;
    }
    let gone = 0,
      gap = 0,
      share = 0;
    /** Light from the four points of a grid round this pixel. Leaves how many were of no use, how far the rest are apart and how much they count for. */
    function look(i, j, s, gw, gh, shs, ocs, lazy) {
      const x = Math.max(0, Math.min(W - 1, i)) / s,
        y = Math.max(0, Math.min(H - 1, j)) / s,
        a = Math.min(gw - 2, x | 0),
        b = Math.min(gh - 2, y | 0),
        u = x - a,
        v = y - b,
        lim = 0.2 + foot * s * 1.8;
      let w = 0,
        sh = 0,
        oc = 0,
        least = 1,
        most = 0,
        low = 1,
        high = 0;
      gone = 0;
      for (let e = 0; e < 4; e++) {
        const cx = e & 1,
          cy = e >> 1,
          part = (cx ? u : 1 - u) * (cy ? v : 1 - v);
        if (part <= 0) continue;
        const p = (b + cy) * gw + a + cx,
          q = Math.min(H - 1, (b + cy) * s) * W + Math.min(W - 1, (a + cx) * s);
        if (lazy && shs[p] === -2) lazy(p, q);
        if (shs[p] < 0) {
          gone++;
          continue;
        }
        const dn = nb[q * 3] * nx + nb[q * 3 + 1] * ny + nb[q * 3 + 2] * nz,
          away = Math.abs(zb[q] - ht);
        if (dn < 0.6 || away > lim) {
          gone++;
          continue;
        }
        const g = part * step01(0.6, 0.86, dn) * (1 - step01(0.5, 1, away / lim)),
          t = shs[p],
          c = ocs[p];
        w += g;
        sh += t * g;
        oc += c * g;
        if (t < least) least = t;
        if (t > most) most = t;
        if (c < low) low = c;
        if (c > high) high = c;
      }
      gap = Math.max(most - least, (high - low) * 1.4);
      share = w;
      if (w > 0) {
        gSh = sh / w;
        gOcc = oc / w;
      }
    }
    /** Light at the pen's point: from the grid where the grid can be trusted, else worked out for this very pixel. */
    function readLight(i, j) {
      look(i, j, E, ew, eh, eSh, eOcc);
      if (o.draft ? share > 0.2 : !gone && gap < 0.1 && share > 0.55) return;
      if (two) {
        look(i, j, S2, fw, fh, fSh, fOcc, fine);
        if (!gone && gap < 0.3 && share > 0.55) return;
      }
      gather();
    }
    for (let j = 0; j < H; j++) {
      if (o.pace && (j & 7) === 0) {
        if ((await o.pace(0.54 + (0.3 * j) / H)) === false) return null;
        use();
      }
      for (let i = 0; i < W; i++) {
        const q = j * W + i;
        if (id[q] < 0) continue;
        spot(i, j, q);
        readLight(i, j);
        shade(id[q]);
        lit[q * 3] = col[0];
        lit[q * 3 + 1] = col[1];
        lit[q * 3 + 2] = col[2];
      }
    }
    // Where two materials meet with no gap between them there is no edge to brush past, so those few pixels
    // get four more looks. Everything else is already smooth.
    const P = [
        [-0.375, -0.125],
        [-0.125, 0.375],
        [0.125, -0.375],
        [0.375, 0.125],
      ],
      ink = lin(o.ink || '#062a22'),
      matOf = (k) => (k < 0 ? -1 : Sculpt.prop(k, 27));
    for (let j = 0; j < H; j++) {
      if (o.pace && (j & 3) === 0) {
        if ((await o.pace(0.84 + (0.16 * j) / H)) === false) return null;
        use();
      }
      for (let i = 0; i < W; i++) {
        const q = j * W + i,
          k = id[q];
        let r = lit[q * 3],
          gg = lit[q * 3 + 1],
          b = lit[q * 3 + 2],
          cover = k >= 0 ? 1 : 0;
        if (k >= 0) {
          const a = matOf(k);
          let seam = false;
          for (let e = 0; e < 4 && !seam; e++) {
            const x = i + (e === 0 ? 1 : e === 1 ? -1 : 0),
              y = j + (e === 2 ? 1 : e === 3 ? -1 : 0);
            if (x < 0 || y < 0 || x >= W || y >= H) continue;
            const p = y * W + x;
            if (
              id[p] >= 0 &&
              Math.abs(zb[p] - zb[q]) < 0.12 + foot * 2 &&
              (matOf(id[p]) !== a ||
                nb[p * 3] * nb[q * 3] +
                  nb[p * 3 + 1] * nb[q * 3 + 1] +
                  nb[p * 3 + 2] * nb[q * 3 + 2] <
                  0.7)
            )
              seam = true;
          }
          if (seam) {
            let c = 0,
              r2 = 0,
              g2 = 0,
              b2 = 0;
            for (const [u, v] of P) {
              const e = march(
                win.x + (i + 0.5 + u) / px,
                win.y - (j + 0.5 + v) / px,
                Math.max(0, zb[q] - 0.4)
              );
              if (e >= 0) {
                normal(0.012, e);
                readLight(i, j);
                shade(e);
                c++;
                r2 += col[0];
                g2 += col[1];
                b2 += col[2];
              }
            }
            if (c) {
              r = r2 / c;
              gg = g2 / c;
              b = b2 / c;
            }
          }
        }
        const e = rim[q] * (cover ? step01(0.12, 0.4, zb[q] - rz[q]) : 1);
        if (e > 0.004) {
          // lay the brushed edge over what is behind it
          const sx = px0(i),
            sy = py0(j),
            vx = R[0] * sx + U[0] * sy - D[0] * FAR,
            vy = R[1] * sx + U[1] * sy - D[1] * FAR,
            vz = R[2] * sx + U[2] * sy - D[2] * FAR,
            l = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz);
          dx = vx * l;
          dy = vy * l;
          dz = vz * l;
          ht = rz[q];
          hx = O[0] + dx * ht;
          hy = O[1] + dy * ht;
          hz = O[2] + dz * ht;
          normal(0.012, ri[q]);
          readLight(i, j);
          shade(ri[q]);
          if (cover) {
            r += (col[0] - r) * e;
            gg += (col[1] - gg) * e;
            b += (col[2] - b) * e;
          } else {
            r = col[0];
            gg = col[1];
            b = col[2];
            cover = e;
          }
        }
        const floor = cover < 1 && fl ? (k < 0 ? fl[q] : 0) : 0,
          a = cover + floor * (1 - cover);
        if (a <= 0.002) continue;
        const s = floor * (1 - cover),
          z = q * 4;
        rgba[z] = OUT[Math.round(clamp01((r * cover + ink[0] * s) / a) * 4096)];
        rgba[z + 1] = OUT[Math.round(clamp01((gg * cover + ink[1] * s) / a) * 4096)];
        rgba[z + 2] = OUT[Math.round(clamp01((b * cover + ink[2] * s) / a) * 4096)];
        rgba[z + 3] = Math.round(a * 255);
      }
    }
    return { data: rgba, width: W, height: H };
  }
  /** Which parts of the picture the figure covers, on a coarse grid. Used to frame it. */
  function mask(g, m, cam) {
    Sculpt.use(g, m);
    const { R, U, D } = cam,
      c = [cam.C[0] * cam.m, cam.C[1], cam.C[2]],
      O = c.map((v, i) => v + D[i] * FAR),
      { lo, hi } = g;
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (let i = 0; i < 8; i++) {
      const [a, b] = cam.see([i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]);
      x0 = Math.min(x0, a);
      x1 = Math.max(x1, a);
      y0 = Math.min(y0, b);
      y1 = Math.max(y1, b);
    }
    const q = 0.16,
      r = q * 0.55,
      W = Math.ceil((x1 - x0) / q),
      H = Math.ceil((y1 - y0) / q),
      on = new Uint8Array(W * H),
      far = hyp(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const sx = x0 + (i + 0.5) * q,
          sy = y1 - (j + 0.5) * q,
          vx = R[0] * sx + U[0] * sy - D[0] * FAR,
          vy = R[1] * sx + U[1] * sy - D[1] * FAR,
          vz = R[2] * sx + U[2] * sy - D[2] * FAR,
          l = 1 / hyp(vx, vy, vz),
          dx = vx * l,
          dy = vy * l,
          dz = vz * l;
        let a = 0,
          b = 1e9;
        for (let e = 0; e < 3; e++) {
          const d = e === 0 ? dx : e === 1 ? dy : dz;
          if (Math.abs(d) < 1e-9) continue;
          const u = (lo[e] - O[e]) / d,
            w = (hi[e] - O[e]) / d;
          a = Math.max(a, Math.min(u, w));
          b = Math.min(b, Math.max(u, w));
        }
        for (let t = a, s = 0; t < b && s < 120; s++) {
          const d = map(O[0] + dx * t, O[1] + dy * t, O[2] + dz * t);
          if (d < r && Sculpt.hit >= 0) {
            on[j * W + i] = 1;
            break;
          }
          t += Math.max(r * 0.8, (d - r * 0.6) * 0.95);
        }
      }
    const hits = (sx, sy) => {
      // one exact look
      const vx = R[0] * sx + U[0] * sy - D[0] * FAR,
        vy = R[1] * sx + U[1] * sy - D[1] * FAR,
        vz = R[2] * sx + U[2] * sy - D[2] * FAR,
        l = 1 / hyp(vx, vy, vz),
        dx = vx * l,
        dy = vy * l,
        dz = vz * l;
      let a = 0,
        b = 1e9;
      for (let e = 0; e < 3; e++) {
        const d = e === 0 ? dx : e === 1 ? dy : dz;
        if (Math.abs(d) < 1e-9) continue;
        const u = (lo[e] - O[e]) / d,
          w = (hi[e] - O[e]) / d;
        a = Math.max(a, Math.min(u, w));
        b = Math.min(b, Math.max(u, w));
      }
      for (let t = a, s = 0; t < b && s < 700; s++) {
        const d = map(O[0] + dx * t, O[1] + dy * t, O[2] + dz * t);
        if (d < 0.02 && Sculpt.hit >= 0) return true;
        t += Math.max(0.02, d * 0.92);
      }
      return false;
    };
    /** The box round what lies inside the given limits. Its sides are found exactly, so a turning figure is framed without a tremble. */
    const within = (xa, xb, ya, yb) => {
      let x0c = 1e9,
        x1c = -1e9,
        y0c = 1e9,
        y1c = -1e9;
      const cells = [];
      for (let j = 0; j < H; j++) {
        const y = y1 - (j + 0.5) * q;
        if (y < ya || y > yb) continue;
        for (let i = 0; i < W; i++) {
          if (!on[j * W + i]) continue;
          const x = x0 + (i + 0.5) * q;
          if (x < xa || x > xb) continue;
          cells.push([x, y]);
          if (x < x0c) x0c = x;
          if (x > x1c) x1c = x;
          if (y < y0c) y0c = y;
          if (y > y1c) y1c = y;
        }
      }
      if (!cells.length) return { x0: -1, x1: 1, y0: -1, y1: 1 };
      const edge = (way, end, most, test) => {
        let best = -1e9;
        const seen = new Set();
        for (const [x, y] of cells) {
          const v = (way[0] ? x : y) * (way[0] + way[1]),
            u = way[0] ? y : x;
          if (v < end - 1.6 * q || seen.has(u)) continue;
          seen.add(u);
          for (const e of [-0.25, 0.25]) {
            let a = end + q;
            while (a > best && a > end - 2 * q && !test(a, u + e * q)) a -= q * 0.5;
            if (a <= best || a <= end - 2 * q) continue;
            let b = a + q * 0.5;
            for (let n = 0; n < 4; n++) {
              const c = (a + b) / 2;
              if (test(c, u + e * q)) a = c;
              else b = c;
            }
            best = Math.max(best, a);
          }
        }
        return Math.min(most, best > -1e9 ? best : end);
      };
      return {
        x0: -edge([-1, 0], -x0c, -xa, (v, u) => hits(-v, u)),
        x1: edge([1, 0], x1c, xb, (v, u) => hits(v, u)),
        y0: -edge([0, -1], -y0c, -ya, (v, u) => hits(u, -v)),
        y1: edge([0, 1], y1c, yb, (v, u) => hits(u, v)),
      };
    };
    return { box: within(-1e9, 1e9, -1e9, 1e9), within };
  }
  /** The part of the picture the ground shadow can reach. */
  function ground(g, cam) {
    const o = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
    for (let i = 0; i < 4; i++) {
      const [x, y] = cam.see([
        i & 1 ? g.hi[0] + 1.2 : g.lo[0] - 1.2,
        0,
        i & 2 ? g.hi[2] + 1.2 : g.lo[2] - 1.2,
      ]);
      o.x0 = Math.min(o.x0, x);
      o.x1 = Math.max(o.x1, x);
      o.y0 = Math.min(o.y0, y);
      o.y1 = Math.max(o.y1, y);
    }
    return o;
  }
  /** Where the shadow lies on the picture: straight below the figure, however far that is under its feet. */
  function under(m, cam) {
    const o = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
    for (const a of m.list) {
      if (a[25] || a[35] || a[33] > 1e5) continue; // cuts and hair throw none
      const r = a[33] * 0.95 + 0.35;
      for (const [dx, dz] of [
        [r, 0],
        [-r, 0],
        [0, r],
        [0, -r],
      ]) {
        const [x, y] = cam.see([a[30] + dx, 0, a[32] + dz]);
        o.x0 = Math.min(o.x0, x);
        o.x1 = Math.max(o.x1, x);
        o.y0 = Math.min(o.y0, y);
        o.y1 = Math.max(o.y1, y);
      }
    }
    return o;
  }
  return { render, mask, ground, under, camera, lin, LIGHTS, FAR };
})();
// === /lolly:shared sculpt-studio ===
