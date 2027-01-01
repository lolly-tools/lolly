// SPDX-License-Identifier: MPL-2.0
// Fauna Mascots: eight animals, one rig, two mediums.
//
// A pose is a skeleton worked out in space (Rig), so the flat drawing and the 3D picture are the same animal
// doing the same thing. Figure turns the skeleton into simple rounds and tubes. Flat, Draw and Things trace those
// as vector artwork; Clay and Kit sculpt them, and Studio lights and paints the result. Page sets either one on
// the canvas with its words. Drawing directions and measurements are in the comments where they are used.

// ── outlines ─────────────────────────────────────────────────────────────────
// Turns "how far is this point from the shape" into one clean closed path. Every silhouette in the flat
// drawings is made this way, so an arm that grows out of a body is a single outline with few points on it.
const Trace = (() => {
  const n1 = (v) => {
    const s = (Math.round(v * 10) / 10).toString();
    return s === '-0' ? '0' : s;
  };
  /** Closed loops where `field` crosses zero inside the box { x0, y0, x1, y1 }. */
  function loops(field, box, cell) {
    const W = Math.ceil((box.x1 - box.x0) / cell) + 1,
      H = Math.ceil((box.y1 - box.y0) / cell) + 1;
    const V = new Float64Array(W * H).fill(NaN),
      B = 4;
    // Whole blocks that are plainly inside or outside are filled without measuring each point.
    for (let j = 0; j < H; j += B)
      for (let i = 0; i < W; i += B) {
        const d = field(box.x0 + (i + B / 2) * cell, box.y0 + (j + B / 2) * cell),
          clear = Math.abs(d) > cell * B * 1.9;
        for (let y = j; y < Math.min(H, j + B); y++)
          for (let x = i; x < Math.min(W, i + B); x++)
            V[y * W + x] = clear ? d : field(box.x0 + x * cell, box.y0 + y * cell);
      }
    for (let i = 0; i < V.length; i++) if (V[i] === 0) V[i] = 1e-6;
    // The rim of the grid always counts as outside, so every loop closes.
    for (let i = 0; i < W; i++) V[i] = V[(H - 1) * W + i] = Math.max(1e-3, V[i]);
    for (let j = 0; j < H; j++) V[j * W] = V[j * W + W - 1] = Math.max(1e-3, V[j * W]);
    const next = new Map(),
      cross = (a, b) => {
        const t = V[a] / (V[a] - V[b]),
          ax = a % W,
          ay = (a / W) | 0,
          bx = b % W,
          by = (b / W) | 0;
        return [box.x0 + (ax + (bx - ax) * t) * cell, box.y0 + (ay + (by - ay) * t) * cell];
      };
    const key = (a, b) => (a < b ? a * 4 + (b - a === 1 ? 0 : 1) : b * 4 + (a - b === 1 ? 0 : 1)),
      at = new Map();
    const link = (a, b, c, d) => {
      const p = key(a, b),
        q = key(c, d);
      if (!at.has(p)) at.set(p, cross(a, b));
      if (!at.has(q)) at.set(q, cross(c, d));
      next.set(p, q);
    };
    for (let j = 0; j < H - 1; j++)
      for (let i = 0; i < W - 1; i++) {
        const a = j * W + i,
          b = a + 1,
          c = b + W,
          d = a + W,
          m = (V[a] < 0 ? 1 : 0) | (V[b] < 0 ? 2 : 0) | (V[c] < 0 ? 4 : 0) | (V[d] < 0 ? 8 : 0);
        // The inside is kept on the right as the loop runs.
        if (m === 1) link(a, d, a, b);
        else if (m === 2) link(a, b, b, c);
        else if (m === 3) link(a, d, b, c);
        else if (m === 4) link(b, c, c, d);
        else if (m === 5) {
          link(a, d, a, b);
          link(b, c, c, d);
        } else if (m === 6) link(a, b, c, d);
        else if (m === 7) link(a, d, c, d);
        else if (m === 8) link(c, d, a, d);
        else if (m === 9) link(c, d, a, b);
        else if (m === 10) {
          link(a, b, b, c);
          link(c, d, a, d);
        } else if (m === 11) link(c, d, b, c);
        else if (m === 12) link(b, c, a, d);
        else if (m === 13) link(b, c, a, b);
        else if (m === 14) link(a, b, a, d);
      }
    const out = [];
    while (next.size) {
      const first = next.keys().next().value,
        L = [];
      let k = first;
      do {
        L.push(at.get(k));
        const q = next.get(k);
        next.delete(k);
        k = q;
      } while (k !== first && k !== undefined && next.has(k));
      if (L.length > 5) out.push(L);
    }
    return out;
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]],
    len = (a) => Math.hypot(a[0], a[1]),
    apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const norm = (a) => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l];
  };
  const bend = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[2] * b[2] + a[3] * b[3])));
  /** The point of the outline nearest to x, y, with the way the outline runs there: [x, y, tx, ty]. */
  function pin(field, x, y, reach) {
    const h = 0.01;
    let tx = 0,
      ty = 0;
    for (let k = 0; k < 4; k++) {
      const d = field(x, y),
        gx = (field(x + h, y) - d) / h,
        gy = (field(x, y + h) - d) / h,
        l = Math.hypot(gx, gy);
      if (!(l > 0.02)) return null;
      tx = gy / l;
      ty = -gx / l;
      if (Math.abs(d) < 0.02 * l) return [x, y, tx, ty];
      const m = Math.min(reach, Math.abs(d) / l) * Math.sign(d);
      x -= (gx / l) * m;
      y -= (gy / l) * m;
    }
    return Math.abs(field(x, y)) < 0.15 ? [x, y, tx, ty] : null;
  }
  /** Where the outline would meet itself if it ran straight on from a and had come straight to b. */
  function cross(a, b) {
    const d = a[2] * b[3] - a[3] * b[2];
    if (Math.abs(d) < 0.01) return null;
    const x = b[0] - a[0],
      y = b[1] - a[1];
    return { on: (x * b[3] - y * b[2]) / d, back: (y * a[2] - x * a[3]) / d };
  }
  /**
   * A rough loop as runs of points that lie on the outline itself. A run goes from one true corner to the next.
   * A corner is a turn that stays however closely it is looked at; a tight curve opens up instead.
   */
  function runs(field, L, cell, sharp) {
    const n0 = L.length,
      S = [0];
    for (let i = 0; i < n0; i++) S.push(S[i] + apart(L[(i + 1) % n0], L[i]));
    const total = S[n0],
      n = Math.max(6, Math.round(total / cell)),
      P = [];
    for (let i = 0, j = 0; i < n; i++) {
      const s = ((i + 0.37) * total) / n;
      while (S[j + 1] < s) j++;
      const t = (s - S[j]) / (S[j + 1] - S[j] || 1),
        a = L[j],
        b = L[(j + 1) % n0],
        q = pin(field, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, cell * 0.8);
      if (q && !(P.length && apart(q, P[P.length - 1]) < cell * 0.12)) P.push(q);
    }
    if (P.length < 4) return null;
    const out = [];
    let run = [];
    const close = (at, a, b) => {
      run.push([at[0], at[1], a[2], a[3]]);
      out.push(run);
      run = [[at[0], at[1], b[2], b[3]]];
    };
    const corner = (a, b) => {
      // Walk along both sides until they meet, which finds a tip the grid was too coarse to see.
      const tail = [];
      let c = cross(a, b);
      for (
        let k = 0;
        k < 16 && c && c.on > -0.05 && c.back > -0.05 && (c.on > 0.12 || c.back > 0.12);
        k++
      ) {
        let a2 = null,
          b2 = null;
        for (let f = 0.8; f > 0.08 && !(a2 && b2); f *= 0.5) {
          const u = Math.min(c.on * f, cell),
            v = Math.min(c.back * f, cell);
          a2 = a2 || (u < 0.03 ? a : pin(field, a[0] + a[2] * u, a[1] + a[3] * u, u));
          b2 = b2 || (v < 0.03 ? b : pin(field, b[0] - b[2] * v, b[1] - b[3] * v, v));
          if (
            a2 &&
            a2 !== a &&
            (bend(a, a2) > 0.5 || (a2[0] - a[0]) * a[2] + (a2[1] - a[1]) * a[3] < u * 0.3)
          )
            a2 = null;
          if (
            b2 &&
            b2 !== b &&
            (bend(b, b2) > 0.5 || (b[0] - b2[0]) * b[2] + (b[1] - b2[1]) * b[3] < v * 0.3)
          )
            b2 = null;
        }
        if (!a2 || !b2 || (a2 === a && b2 === b)) break;
        if (a2 !== a) run.push(a2);
        if (b2 !== b) tail.unshift(b2);
        a = a2;
        b = b2;
        c = cross(a, b);
      }
      const near = c && c.on > -0.5 && c.back > -0.5 && c.on < 4 && c.back < 4,
        at = near
          ? [a[0] + a[2] * c.on, a[1] + a[3] * c.on]
          : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (apart(at, a) < 0.12 && run.length > 1) run.pop();
      close(at, a, b);
      if (tail.length && apart(at, tail[0]) < 0.12) tail.shift();
      run.push(...tail);
    };
    const between = (a, b, deep) => {
      const turn = bend(a, b),
        gap = apart(a, b);
      if (turn < 0.3) return;
      if (gap < 0.4 || !deep) {
        if (turn > sharp) corner(a, b);
        return;
      }
      const m = pin(field, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, gap);
      if (!m || apart(a, m) > gap * 0.97 || apart(m, b) > gap * 0.97) {
        if (turn > sharp) corner(a, b);
        return;
      }
      between(a, m, deep - 1);
      run.push(m);
      between(m, b, deep - 1);
    };
    for (let i = 0; i < P.length; i++) {
      run.push(P[i]);
      between(P[i], P[(i + 1) % P.length], 7);
    }
    if (!out.length) {
      // No corner anywhere: one smooth loop, begun at its highest point, where a person would put the first node.
      let t = 0;
      for (let i = 1; i < run.length; i++) if (run[i][1] < run[t][1]) t = i;
      return [[...run.slice(t), ...run.slice(0, t + 1)]];
    }
    // The loop began in the middle of a run, so its end belongs in front of its beginning.
    out[0] = [...run, ...out[0]];
    // Two corners a hair apart are one tip.
    for (let i = 0; i < out.length && out.length > 2; i++) {
      const r = out[i],
        A = out[(i + out.length - 1) % out.length],
        B = out[(i + 1) % out.length];
      let long = 0;
      for (let k = 1; k < r.length; k++) long += apart(r[k], r[k - 1]);
      if (long > 2.2) continue;
      const a = A[A.length - 1],
        b = B[0],
        c = cross(a, b),
        at =
          c && c.on > -1 && c.back > -1 && c.on < 5 && c.back < 5
            ? [a[0] + a[2] * c.on, a[1] + a[3] * c.on]
            : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      A[A.length - 1] = [at[0], at[1], a[2], a[3]];
      B[0] = [at[0], at[1], b[2], b[3]];
      out.splice(i--, 1);
    }
    return out;
  }
  /** Cubic curves through a run of points, split only where one curve cannot follow them. */
  function fit(P, a, b, tol, out) {
    const n = b - a,
      p = P[a],
      q = P[b],
      straight = apart(p, q);
    const curve = (l, r) => [
      p[0] + p[2] * l,
      p[1] + p[3] * l,
      q[0] - q[2] * r,
      q[1] - q[3] * r,
      q[0],
      q[1],
    ];
    if (n < 2) {
      // The handles of a round arc that leaves and arrives in these directions.
      const l = straight / (1.5 * (1 + Math.cos(bend(p, q) / 2)));
      out.push(curve(l, l));
      return;
    }
    let u = [0];
    for (let i = a + 1; i <= b; i++) u.push(u[u.length - 1] + apart(P[i], P[i - 1]));
    const total = u[u.length - 1];
    u = u.map((v) => v / total);
    let best = 1e9,
      split = n >> 1,
      found = null;
    for (let pass = 0; pass < 7 && best > tol; pass++) {
      // How long the two handles must be for the least distance to the points. After a first guess only the
      // distance across the outline counts, because a point is free to slide along it: that settles in a few goes.
      let c00 = 0,
        c01 = 0,
        c11 = 0,
        x0 = 0,
        x1 = 0;
      for (let i = 1; i < n; i++) {
        const t = u[i],
          s = 1 - t,
          b1 = 3 * t * s * s,
          b2 = 3 * t * t * s,
          h0 = s * s * s + b1,
          h1 = t * t * t + b2,
          e = P[a + i],
          rx = e[0] - p[0] * h0 - q[0] * h1,
          ry = e[1] - p[1] * h0 - q[1] * h1;
        for (let k = pass ? 1 : 0; k < 2; k++) {
          const dx = k ? -e[3] : e[2],
            dy = k ? e[2] : e[3],
            A = (dx * p[2] + dy * p[3]) * b1,
            C = -(dx * q[2] + dy * q[3]) * b2,
            r = dx * rx + dy * ry;
          c00 += A * A;
          c01 += A * C;
          c11 += C * C;
          x0 += A * r;
          x1 += C * r;
        }
      }
      const det = c00 * c11 - c01 * c01;
      let l = det > 1e-9 ? (x0 * c11 - x1 * c01) / det : 0,
        r = det > 1e-9 ? (c00 * x1 - c01 * x0) / det : 0;
      if (!(l > straight * 1e-3) || !(r > straight * 1e-3) || l > total || r > total)
        l = r = total / 3;
      const c = curve(l, r),
        [bx, by, cx, cy, ex, ey] = c;
      let worst = 0,
        at = 1;
      for (let i = 1; i < n; i++) {
        let t = u[i],
          far = 0;
        for (let k = 0; k < 3; k++) {
          const s = 1 - t,
            x =
              s * s * s * p[0] +
              3 * s * s * t * bx +
              3 * s * t * t * cx +
              t * t * t * ex -
              P[a + i][0],
            y =
              s * s * s * p[1] +
              3 * s * s * t * by +
              3 * s * t * t * cy +
              t * t * t * ey -
              P[a + i][1],
            dx = 3 * s * s * (bx - p[0]) + 6 * s * t * (cx - bx) + 3 * t * t * (ex - cx),
            dy = 3 * s * s * (by - p[1]) + 6 * s * t * (cy - by) + 3 * t * t * (ey - cy),
            g = dx * dx + dy * dy;
          far = Math.hypot(x, y);
          if (k < 2 && g > 1e-9) t = Math.max(0, Math.min(1, t - (x * dx + y * dy) / g));
        }
        u[i] = t;
        if (far > worst) {
          worst = far;
          at = i;
        }
      }
      if (worst < best) {
        best = worst;
        split = at;
        found = c;
      }
    }
    if (best <= tol) {
      out.push(found);
      return;
    }
    // Part it where the fit is worst, but not so near an end that a crumb is left over.
    const least = Math.min(n >> 1, 1 + (n >> 3)),
      m = a + Math.max(least, Math.min(n - least, split));
    fit(P, a, m, tol, out);
    fit(P, m, b, tol, out);
  }
  /** One rough loop as path data: few points, true curves, and corners that are corners. */
  function smooth(field, L, cell, tol, sharp) {
    const R = runs(field, L, cell, sharp);
    if (!R) return '';
    let d = 'M' + n1(R[0][0][0]) + ' ' + n1(R[0][0][1]);
    for (const r of R) {
      if (r.length < 2) continue;
      // The way through a point is the average with its neighbours, so a joint inside a limb leaves no kink.
      const P = r.map((p, i) => {
        if (!i || i === r.length - 1) return p;
        const a = r[i - 1],
          b = r[i + 1],
          u = apart(a, p),
          v = apart(p, b),
          w = u + v || 1,
          [x, y] = norm([p[2] + (a[2] * v + b[2] * u) / w, p[3] + (a[3] * v + b[3] * u) / w]);
        return [p[0], p[1], x, y];
      });
      // Nodes go where the outline runs level or upright, as in a drawn letter; more only where they are needed.
      const out = [],
        last = P.length - 1;
      let from = 0;
      for (let i = 1; i < last; i++) {
        if (P[i][2] * P[i + 1][2] >= 0 && P[i][3] * P[i + 1][3] >= 0) continue;
        if (apart(P[i], P[from]) < 9 || apart(P[i], P[last]) < 9) continue;
        fit(P, from, i, tol, out);
        from = i;
      }
      fit(P, from, last, tol, out);
      for (const k of out) d += 'C' + k.map(n1).join(' ');
    }
    return d + 'Z';
  }
  const area = (L) => {
    let a = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i],
        q = L[(i + 1) % L.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(a / 2);
  };
  /** The shape inside `field` as path data, or '' when nothing is there. */
  function shape(field, box, o = {}) {
    const cell = o.cell || 4.5;
    return loops(field, box, cell)
      .filter((L) => area(L) > (o.least || 14))
      .map((L) => smooth(field, L, cell, o.tol || 0.22, ((o.sharp || 34) * Math.PI) / 180))
      .join('');
  }
  /** A smooth path through points, closed unless `open`; a point with a third value is a corner. */
  function through(pts, open) {
    const n = pts.length;
    let d = 'M' + n1(pts[0][0]) + ' ' + n1(pts[0][1]);
    const tan = (i) => {
      const a = pts[(i + n - 1) % n],
        b = pts[(i + 1) % n];
      return pts[i][2] || (open && (i === 0 || i === n - 1))
        ? null
        : [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6];
    };
    for (let i = 0; i < (open ? n - 1 : n); i++) {
      const p = pts[i],
        q = pts[(i + 1) % n],
        s = tan(i),
        t = tan((i + 1) % n),
        l = len(sub(q, p)),
        own = (v) => {
          const m = len(v),
            c = m > l * 0.42 ? (l * 0.42) / m : 1;
          return [v[0] * c, v[1] * c];
        };
      const e = [(q[0] - p[0]) / 3, (q[1] - p[1]) / 3],
        a = s ? own(s) : t ? e : null,
        b = t ? own(t) : s ? e : null;
      d += a
        ? 'C' + [p[0] + a[0], p[1] + a[1], q[0] - b[0], q[1] - b[1], q[0], q[1]].map(n1).join(' ')
        : 'L' + n1(q[0]) + ' ' + n1(q[1]);
    }
    return open ? d : d + 'Z';
  }
  return { shape, loops, smooth, through, n1 };
})();

// === lolly:shared sculpt - generated from community/_shared/sculpt.js; edit there and run pnpm run sync:shared ===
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

// === lolly:shared sculpt-studio - generated from community/_shared/sculpt.js; edit there and run pnpm run sync:shared ===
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

// ── the cast ─────────────────────────────────────────────────────────────────
// Each animal is a handful of measurements, a head and its markings. The flat drawing and the 3D figure are
// both made from these, so they always agree. `air` is where a raised hand is clear of ears and cheek fur, from
// the middle of the head: beside it and above it. `carry` holds a thing lower, further out and tipped, clear of a long muzzle. One unit is 56 px of the 800 px drawing; y runs up, z towards
// the viewer. Colours come from the animal, never from the design system: a koala stays a koala.
const CREAM = '#fff3d9',
  INK = '#202435',
  WHITE = '#fffdfa',
  PINK = '#f29389';
// `feet`: `heel` is the radius of the heel and `back` how far it stands behind the ankle, `step` the instep (half width, half
// height, half length, forward), each toe is [outwards, forwards, radius] and `ball` the big pad (outwards, forwards, half sizes).
const CAST = {
  ibis: {
    name: 'Australian white ibis',
    build: 'ibis',
    bill: true,
    air: [[3.6, -0.8], [3.4, 1.6]],
    hat: 1.58,
    fur: '#fffaf1',
    dark: '#3c485d',
    line: '#161929',
    shade: '#cfdae1',
    light: '#ffffff',
    belly: '#fffef6',
    bellyShade: '#e4e5e1',
    crown: { fur: '#313449', shade: '#202237', light: '#555c74', dark: '#171b30' },
    pale: '#eee9de',
    paw: '#e88a7d',
    primary: '#34374e',
    pad: '#bc5a54',
    hip: 4.78, rp: 2.23, rb: 2.12, rc: 1.29, rn: 0.61,
    spine: 1.94, neck: 2.62, up: 1.73, sw: 1.34, sh: -0.23, hw: 0.87,
    arm: { u: 1.9, f: 1.63, r: [0.91, 0.95, 0.54] },
    hand: 0.92,
    leg: { t: 2.06, s: 2.56, r: [0.71, 0.25, 0.22] },
    foot: { l: 2.02, w: 0.78, h: 0.3 },
    a: 2.06, b: 1.89, c: 1.81, chinY: -1.69,
    skull: [
      [0, 0.11, 0, 2.02, 1.83, 1.71],
      [-0.83, -0.4, 0.18, 1.16, 1.09, 1.18],
      [0.83, -0.4, 0.18, 1.16, 1.09, 1.18],
      [0, -0.86, 0.66, 1.13, 0.82, 1.07],
    ],
    ears: { kind: 'none', x: 1.92, y: 0, z: 0 },
    eye: { x: 0.98, y: 0.16, r: 0.63, iris: '#b65b3f', lid: '#42455b' },
    brow: 0.82,
    nose: { y: -0.32, w: 0.45, h: 0.35, d: 0.4, kind: 'none' },
    mouth: { y: -0.94, w: 0.36 },
    blush: { x: 1.39, y: -0.59, c: '#de8479' },
    marks: (M) => M.both('cheek', '#454b62', [
      [0.26, -0.21], [0.79, 0.18], [1.67, 0.02], [1.89, -0.45],
      [1.29, -1.08], [0.59, -0.93],
    ]),
    feet: {
      heel: 0.27, back: 0.22, sock: 1.77, step: [0.38, 0.29, 0.46, 0.12],
      toes: [[0.74, 1.17, 0.18, 0.13], [0, 1.8, 0.19, 0.17], [-0.71, 1.23, 0.18, 0.13]],
      ball: [0, 0.16, 0.3, 0.24],
    },
  },
  koala: {
    name: 'Koala',
    build: 'koala',
    snout: 0.5,
    air: [
      [4.75, -1.35],
      [5.0, 1.0],
    ],
    hat: 2.0,
    fur: '#98adbe',
    dark: '#50617a',
    shade: '#7f95a9',
    light: '#c6dae3',
    belly: CREAM,
    bellyShade: '#ead7bc',
    pad: '#f0a09a',
    line: '#50617a',
    hip: 2.98,
    rp: 2.28,
    rb: 2.26,
    rc: 1.72,
    rn: 1.32,
    spine: 2.28,
    neck: 0.52,
    up: 2.35,
    sw: 1.5,
    sh: -0.16,
    hw: 1.14,
    arm: { u: 1.72, f: 1.55, r: [0.84, 0.78, 0.68] },
    hand: 1.0,
    leg: { t: 1.28, s: 1.24, r: [1.2, 0.98, 0.72] },
    foot: { l: 1.75, w: 0.7, h: 0.5 },
    a: 3.15,
    b: 2.75,
    c: 2.6,
    chinY: -2.45,
    skull: [
      [0, 0.2, 0, 2.86, 2.55, 2.45],
      [-1.45, -0.85, 0.2, 1.72, 1.6, 1.7],
      [1.45, -0.85, 0.2, 1.72, 1.6, 1.7],
      [0, -1.3, 1.25, 1.5, 1.22, 1.35],
    ],
    ears: {
      kind: 'round',
      x: 2.72,
      y: 1.22,
      z: -0.4,
      r: [1.62, 1.6, 0.6],
      roll: 18,
      inner: '#ecaea6',
      deep: '#d98983',
      fluff: true,
    },
    tuft: { n: 5, x: 0, y: 2.62, z: 0.35, s: 0.95 },
    eye: { x: 1.56, y: 0.02, r: 0.7, iris: '#6b4a33' },
    brow: 0.98,
    nose: { y: -0.42, w: 0.86, h: 1.0, d: 0.62, kind: 'koala', c: INK },
    mouth: { y: -1.72, w: 0.62 },
    blush: { x: 1.98, y: -1.02, c: '#f0a5a0' },
    marks: (M) => [
      M.blob('muzzle', CREAM, [
        [0, -0.55],
        [0.78, -0.72],
        [1.28, -1.35],
        [1.06, -2.05],
        [0, -2.5],
        [-1.06, -2.05],
        [-1.28, -1.35],
        [-0.78, -0.72],
      ]),
      ...M.both('light', '#c6dae3', [
        [2.55, -0.35, 1],
        [2.35, -1.25],
        [1.75, -1.95, 1],
        [2.3, -1.72],
        [2.85, -1.05],
      ]),
    ],
    feet: {
      heel: 0.46,
      back: 0.3,
      step: [0.6, 0.6, 0.72, 0.12],
      toes: [
        [0.54, 1.04, 0.28],
        [0.03, 1.32, 0.33],
        [-0.52, 1.0, 0.31],
      ],
      ball: [0, 0.3, 0.46, 0.4],
    },
  },
  quoll: {
    name: 'Spotted quoll',
    build: 'quoll',
    snout: 0.9,
    air: [
      [4.25, -0.75],
      [4.1, 1.6],
    ],
    hat: 1.45,
    fur: '#bf693f',
    dark: '#7d3a2d',
    shade: '#a35535',
    light: '#ec985e',
    belly: CREAM,
    bellyShade: '#ead7bc',
    pad: '#f0958c',
    line: '#7d3a2d',
    pale: '#f4b98d',
    hip: 3.0,
    rp: 1.82,
    rb: 1.78,
    rc: 1.44,
    rn: 1.12,
    spine: 2.38,
    neck: 0.52,
    up: 2.3,
    sw: 1.26,
    sh: -0.12,
    hw: 0.94,
    arm: { u: 1.7, f: 1.55, r: [0.7, 0.62, 0.55] },
    hand: 0.92,
    leg: { t: 1.35, s: 1.3, r: [1.02, 0.8, 0.58] },
    foot: { l: 1.75, w: 0.6, h: 0.44 },
    a: 2.95,
    b: 2.55,
    c: 2.5,
    chinY: -2.3,
    skull: [
      [0, 0.25, 0, 2.7, 2.4, 2.35],
      [-1.35, -0.7, 0.2, 1.62, 1.35, 1.6],
      [1.35, -0.7, 0.2, 1.62, 1.35, 1.6],
      [0, -1.05, 1.55, 1.22, 1.0, 1.35],
    ],
    ears: {
      kind: 'oval',
      x: 1.72,
      y: 2.22,
      z: -0.35,
      r: [0.9, 1.26, 0.42],
      roll: -16,
      inner: '#ed9983',
      deep: '#c2675a',
    },
    tuft: { n: 4, x: 0, y: 2.5, z: 0.35, s: 0.85 },
    cheeks: { x: 2.55, y: -0.75, z: 0.25, s: 0.95 },
    eye: { x: 1.42, y: 0.08, r: 0.68, iris: '#5b3420', lid: '#97492f' },
    brow: 0.96,
    nose: { y: -0.62, w: 0.62, h: 0.44, d: 0.42, kind: 'button', c: '#cf7168', lit: '#ffc9bf' },
    mouth: { y: -1.32, w: 0.58 },
    blush: { x: 1.98, y: -0.98, c: '#f0a58f' },
    marks: (M) => [
      ...M.both('mask', '#97492f', [
        [0.5, 0.1],
        [0.78, 0.95],
        [1.48, 1.34],
        [2.18, 1.02],
        [2.42, 0.2],
        [2.1, -0.62],
        [1.2, -0.75],
      ]),
      M.blob('blaze', CREAM, [
        [0, 1.55, 1],
        [0.32, 0.55],
        [0.62, -0.3],
        [0, -0.62],
        [-0.62, -0.3],
        [-0.32, 0.55],
      ]),
      M.blob('muzzle', CREAM, [
        [0, -0.2],
        [0.75, -0.48],
        [1.6, -0.72],
        [2.55, -0.72, 1],
        [1.95, -1.5],
        [1.0, -2.2],
        [0, -2.5],
        [-1.0, -2.2],
        [-1.95, -1.5],
        [-2.55, -0.72, 1],
        [-1.6, -0.72],
        [-0.75, -0.48],
      ]),
      ...M.dots(CREAM, [
        [0.4, 2.05, 0.15],
        [1.08, 1.72, 0.2, 0.26],
        [1.72, 1.78, 0.2],
        [2.12, 1.46, 0.14],
        [0, 1.95, 0.12],
        [2.62, -0.1, 0.14],
      ]),
    ],
    // Blotches of several sizes, thrown on without a pattern: how far along the part, how far round it in degrees (on the trunk 0 is
    // the front, on a limb 90 is) and the radius. On the head: round from the front, up, and the radius.
    spots: {
      c: CREAM,
      body: [
        [0.2, 60, 0.29],
        [0.42, 68, 0.17],
        [0.62, 62, 0.24],
        [0.31, -64, 0.19],
        [0.54, -66, 0.28],
        [0.12, -80, 0.17],
        [0.34, 102, 0.31],
        [0.56, 98, 0.18],
        [0.25, -106, 0.3],
        [0.46, -100, 0.18],
        [0.66, -102, 0.24],
        [0.13, 146, 0.26],
        [0.3, 178, 0.38],
        [0.42, 138, 0.2],
        [0.58, 156, 0.31],
        [0.18, -150, 0.19],
        [0.42, -142, 0.32],
        [0.6, -162, 0.19],
        [0.74, 124, 0.19],
        [0.78, -138, 0.28],
        [0.8, 172, 0.22],
      ],
      arms: [
        [
          [0.22, 66, 0.18],
          [0.42, 112, 0.27],
          [0.66, 66, 0.18],
          [0.36, 2, 0.21],
          [0.62, -26, 0.24],
          [0.44, 232, 0.25],
          [0.68, 262, 0.17],
        ],
        [
          [0.26, 124, 0.24],
          [0.5, 72, 0.18],
          [0.68, 118, 0.25],
          [0.4, 184, 0.19],
          [0.6, 200, 0.22],
          [0.46, 292, 0.25],
          [0.7, 268, 0.16],
        ],
      ],
      legs: [
        [
          [0.4, 48, 0.28],
          [0.6, 76, 0.16],
          [0.54, -10, 0.2],
          [0.42, -78, 0.24],
        ],
        [
          [0.38, 118, 0.19],
          [0.56, 142, 0.27],
          [0.5, 200, 0.18],
          [0.42, 262, 0.26],
        ],
      ],
      tail: [
        [0.23, 84, 0.2],
        [0.34, 142, 0.3],
        [0.43, 66, 0.22],
        [0.53, 112, 0.34],
        [0.64, 62, 0.2],
        [0.68, 142, 0.24],
        [0.79, 96, 0.31],
        [0.9, 74, 0.18],
        [0.3, 252, 0.27],
        [0.42, 302, 0.2],
        [0.5, 236, 0.31],
        [0.61, 290, 0.21],
        [0.7, 240, 0.28],
        [0.83, 290, 0.22],
        [0.37, 10, 0.24],
        [0.58, 190, 0.22],
        [0.7, 352, 0.24],
      ],
      head: [
        [118, 34, 0.29],
        [150, 60, 0.21],
        [-122, 28, 0.23],
        [-150, 54, 0.31],
        [178, 32, 0.38],
        [150, 8, 0.23],
        [-152, 8, 0.27],
        [108, 4, 0.18],
        [-108, 58, 0.2],
        [124, -18, 0.28],
        [-124, -20, 0.2],
      ],
    },
    tail: { r: [0.46, 0.6, 0.76, 0.78, 0.6, 0.2], l: 6.4, tip: 0.1, kind: 'brush' },
    feet: {
      heel: 0.34,
      back: 0.5,
      step: [0.42, 0.52, 0.62, 0.02],
      toes: [
        [0.35, 1.12, 0.23],
        [0, 1.36, 0.26],
        [-0.35, 1.12, 0.23],
      ],
      ball: [0, 0.5, 0.34, 0.32],
    },
  },
  quokka: {
    name: 'Quokka',
    build: 'quokka',
    snout: 1.0,
    air: [
      [4.05, -0.7],
      [3.9, 1.5],
    ],
    hat: 1.6,
    fur: '#ae8c6e',
    dark: '#584133',
    shade: '#93745a',
    light: '#d6bb9b',
    belly: '#f2dfc2',
    bellyShade: '#dbc19d',
    pad: '#d98f7d',
    line: '#5c402e',
    paw: '#745039',
    hip: 2.6,
    rp: 2.12,
    rb: 2.12,
    rc: 1.46,
    rn: 1.14,
    spine: 2.15,
    neck: 0.46,
    up: 2.3,
    sw: 1.18,
    sh: -0.1,
    hw: 1.3,
    arm: { u: 1.55, f: 1.5, r: [0.6, 0.52, 0.45] },
    hand: 0.84,
    leg: { t: 1.35, s: 1.25, r: [1.5, 0.98, 0.54] },
    foot: { l: 2.75, w: 0.62, h: 0.42 },
    a: 3.0,
    b: 2.6,
    c: 2.6,
    chinY: -2.35,
    skull: [
      [0, 0.3, 0, 2.52, 2.36, 2.36],
      [-1.2, -0.84, 0.45, 1.72, 1.46, 1.66],
      [1.2, -0.84, 0.45, 1.72, 1.46, 1.66],
      [0, -1.0, 1.82, 1.16, 1.12, 1.46],
    ],
    ears: {
      kind: 'round',
      x: 1.62,
      y: 2.3,
      z: -0.4,
      r: [0.74, 0.98, 0.42],
      roll: -10,
      inner: '#c8917a',
      deep: '#94614f',
    },
    tuft: { n: 5, x: 0, y: 2.44, z: 0.3, s: 0.8 },
    eye: { x: 1.36, y: 0.16, r: 0.66, iris: '#3b241a', lid: '#d6bb9b', big: 0.86 },
    brow: 0.94,
    nose: { y: -0.44, w: 0.7, h: 0.5, d: 0.45, kind: 'button', c: '#2a2029' },
    mouth: { y: -1.04, w: 0.94, smile: 1 },
    blush: { x: 2.1, y: -0.78, c: '#ee9f87' },
    marks: (M) => [
      M.blob('crown', '#8d6f57', [
        [0, 3.0],
        [1.55, 2.62],
        [2.2, 1.95],
        [2.42, 1.2, 1],
        [1.8, 1.52],
        [0.98, 1.34],
        [0.46, 0.6],
        [0.3, -0.1],
        [0, -0.4],
        [-0.3, -0.1],
        [-0.46, 0.6],
        [-0.98, 1.34],
        [-1.8, 1.52],
        [-2.42, 1.2, 1],
        [-2.2, 1.95],
        [-1.55, 2.62],
      ]),
      ...M.both('ring', '#d6bb9b', [
        [0.72, 0.28],
        [0.95, 0.95],
        [1.55, 1.1],
        [2.12, 0.75],
        [2.2, 0.0],
        [1.65, -0.42],
        [1.0, -0.32],
      ]),
      M.blob('muzzle', '#f2dfc2', [
        [0, -0.06],
        [0.58, -0.24],
        [1.02, -0.6],
        [1.42, -1.1],
        [1.2, -1.84],
        [0.66, -2.24],
        [0, -2.36],
        [-0.66, -2.24],
        [-1.2, -1.84],
        [-1.42, -1.1],
        [-1.02, -0.6],
        [-0.58, -0.24],
      ]),
    ],
    tail: { r: [0.74, 0.58, 0.44, 0.33, 0.24, 0.13], l: 4.8, tip: 0.1, kind: 'thin' },
    feet: {
      heel: 0.36,
      back: 0.5,
      step: [0.42, 0.54, 0.7, 0.04],
      toes: [
        [0.41, 1.42, 0.23],
        [0.02, 1.76, 0.29, 0.8],
        [-0.39, 1.34, 0.21],
      ],
      ball: [0, 0.56, 0.34, 0.56],
    },
  },
  wallaby: {
    name: 'Wallaby',
    build: 'wallaby',
    snout: 2.6,
    air: [
      [3.7, -0.5],
      [3.7, 1.6],
    ],
    carry: [0.7, 0.45, 10],
    hat: 1.1,
    fur: '#a58a7c',
    dark: '#54403d',
    shade: '#8a7067',
    light: '#cbb3a3',
    belly: '#f6e8d6',
    bellyShade: '#dfcab4',
    pad: '#cf8f82',
    line: '#54403d',
    paw: '#4a3a3c',
    rufous: '#c4764a',
    hip: 3.15,
    rp: 1.92,
    rb: 1.8,
    rc: 1.34,
    rn: 0.96,
    spine: 2.45,
    neck: 0.55,
    up: 1.95,
    sw: 1.1,
    sh: -0.15,
    hw: 1.14,
    arm: { u: 1.5, f: 1.42, r: [0.58, 0.48, 0.42] },
    hand: 0.8,
    leg: { t: 1.75, s: 1.6, r: [1.34, 0.74, 0.38] },
    foot: { l: 2.95, w: 0.56, h: 0.4 },
    a: 2.35,
    b: 2.35,
    c: 2.3,
    chinY: -2.35,
    skull: [
      [0, 0.42, 0, 2.18, 2.08, 2.1],
      [-0.92, -0.42, 0.45, 1.28, 1.3, 1.4],
      [0.92, -0.42, 0.45, 1.28, 1.3, 1.4],
      [0, -0.95, 1.7, 1.12, 1.12, 1.45],
      [0, -1.15, 2.35, 0.86, 0.8, 0.95],
    ],
    ears: {
      kind: 'long',
      x: 1.2,
      y: 2.45,
      z: -0.35,
      r: [0.72, 1.95, 0.4],
      roll: -20,
      inner: '#efb7a2',
      deep: '#cf8473',
      rim: '#c4764a',
    },
    tuft: { n: 3, x: 0, y: 2.38, z: 0.3, s: 0.55 },
    eye: { x: 1.2, y: 0.36, r: 0.6, iris: '#3d2620', lid: '#c4764a', big: 0.84 },
    brow: 0.9,
    nose: { y: -0.72, w: 0.6, h: 0.46, d: 0.42, kind: 'button', c: '#241f28' },
    mouth: { y: -1.38, w: 0.62 },
    blush: { x: 1.62, y: -0.62, c: '#e9977f' },
    marks: (M) => [
      ...M.both('eyepatch', '#c4764a', [
        [0.36, 0.2],
        [0.55, 1.0],
        [1.2, 1.3],
        [1.85, 1.0],
        [2.0, 0.25],
        [1.5, -0.4],
        [0.75, -0.35],
      ]),
      M.blob('bridge', '#54403d', [
        [0, 1.9, 1],
        [0.3, 1.0],
        [0.4, 0.1],
        [0.62, -0.62],
        [0, -0.95],
        [-0.62, -0.62],
        [-0.4, 0.1],
        [-0.3, 1.0],
      ]),
      M.blob('muzzle', '#f6e8d6', [
        [0, -0.62],
        [0.6, -0.58],
        [1.12, -0.48],
        [1.7, -0.25],
        [2.2, 0.02, 1],
        [2.1, -0.66],
        [1.62, -1.08],
        [1.2, -1.42],
        [0.86, -2.0],
        [0, -2.36],
        [-0.86, -2.0],
        [-1.2, -1.42],
        [-1.62, -1.08],
        [-2.1, -0.66],
        [-2.2, 0.02, 1],
        [-1.7, -0.25],
        [-1.12, -0.48],
        [-0.6, -0.58],
      ]),
    ],
    tail: { r: [1.05, 0.92, 0.76, 0.6, 0.44, 0.24], l: 6.9, tip: 0.12, kind: 'prop' },
    feet: {
      heel: 0.32,
      back: 0.56,
      step: [0.36, 0.5, 0.7, 0],
      toes: [
        [0.37, 1.66, 0.21],
        [0.02, 2.02, 0.27, 0.8],
        [-0.35, 1.56, 0.19],
      ],
      ball: [0, 0.66, 0.3, 0.62],
    },
  },
  cat: {
    name: 'Black cat',
    build: 'cat',
    snout: 0.6,
    air: [
      [4.3, -0.7],
      [4.15, 1.6],
    ],
    hat: 1.42,
    fur: '#363b54',
    dark: '#15172a',
    shade: '#282c43',
    light: '#6a7298',
    belly: '#454b68',
    bellyShade: '#363b54',
    pad: '#e58f9d',
    line: '#0e1020',
    rim: '#8791b8',
    pale: '#c9cfe6',
    hip: 3.2,
    rp: 1.6,
    rb: 1.5,
    rc: 1.28,
    rn: 0.98,
    spine: 2.5,
    neck: 0.55,
    up: 2.2,
    sw: 1.08,
    sh: -0.1,
    hw: 0.84,
    arm: { u: 1.75, f: 1.62, r: [0.58, 0.51, 0.47] },
    hand: 0.84,
    leg: { t: 1.55, s: 1.45, r: [0.94, 0.68, 0.5] },
    foot: { l: 1.55, w: 0.55, h: 0.42 },
    a: 2.95,
    b: 2.35,
    c: 2.35,
    chinY: -2.1,
    skull: [
      [0, 0.2, 0, 2.62, 2.25, 2.25],
      [-1.35, -0.72, 0.3, 1.55, 1.28, 1.45],
      [1.35, -0.72, 0.3, 1.55, 1.28, 1.45],
      [0, -1.0, 1.6, 1.0, 0.8, 0.95],
    ],
    ears: {
      kind: 'point',
      x: 1.72,
      y: 1.62,
      z: -0.25,
      r: [1.05, 1.9, 0.5],
      roll: -16,
      inner: '#c97b91',
      deep: '#8f4f68',
      fluff: true,
    },
    cheeks: { x: 2.5, y: -0.82, z: 0.25, s: 0.98 },
    eye: { x: 1.3, y: 0.05, r: 0.8, iris: '#c8df5a', cat: true },
    brow: 1.02,
    nose: { y: -0.72, w: 0.34, h: 0.24, d: 0.25, kind: 'cat', c: '#e58f9d' },
    mouth: { y: -1.12, w: 0.62, cat: true },
    blush: { x: 2.0, y: -0.92, c: '#a4567a' },
    whiskers: '#dfe4f6',
    marks: (M) => [
      M.blob('puffs', '#454b68', [
        [0, -0.62],
        [0.55, -0.62],
        [1.02, -1.05],
        [0.85, -1.55],
        [0.3, -1.82],
        [0, -1.86],
        [-0.3, -1.82],
        [-0.85, -1.55],
        [-1.02, -1.05],
        [-0.55, -0.62],
      ]),
    ],
    tail: { r: [0.48, 0.44, 0.4, 0.37, 0.34, 0.2], l: 7.4, tip: 0.4, kind: 'cat' },
    feet: {
      heel: 0.42,
      back: 0.34,
      step: [0.52, 0.56, 0.7, 0.06],
      toes: [
        [0.45, 1.18, 0.31],
        [0, 1.32, 0.33],
        [-0.45, 1.18, 0.31],
      ],
      ball: [0, 0.5, 0.42, 0.34],
    },
  },
  cavoodle: {
    name: 'Cavoodle',
    build: 'cavoodle',
    snout: 0.9,
    air: [
      [5.0, -0.9],
      [5.2, 1.6],
      [5.6, -0.6],
    ],
    hat: 1.75,
    fur: '#d99a5b',
    dark: '#8a5128',
    shade: '#bf7f43',
    light: '#f3c48c',
    belly: '#fbe6c6',
    bellyShade: '#ecca9d',
    pad: '#8f6460',
    line: '#8a5128',
    curl: 1,
    earFur: '#c17f41',
    hip: 3.02,
    rp: 1.82,
    rb: 1.78,
    rc: 1.58,
    rn: 1.22,
    spine: 2.26,
    neck: 0.55,
    up: 2.35,
    sw: 1.3,
    sh: -0.12,
    hw: 0.96,
    arm: { u: 1.62, f: 1.48, r: [0.78, 0.74, 0.74] },
    hand: 0.94,
    leg: { t: 1.34, s: 1.28, r: [1.04, 0.88, 0.8] },
    foot: { l: 1.55, w: 0.68, h: 0.5 },
    a: 2.95,
    b: 2.65,
    c: 2.55,
    chinY: -2.4,
    skull: [
      [0, 0.15, 0, 2.55, 2.35, 2.35],
      [0, 1.65, 0.2, 2.05, 1.35, 1.75],
      [-1.15, -0.8, 0.5, 1.6, 1.45, 1.55],
      [1.15, -0.8, 0.5, 1.6, 1.45, 1.55],
      [0, -1.03, 1.86, 1.36, 1.14, 1.36],
    ],
    ears: { kind: 'drop', x: 2.32, y: 1.35, z: -0.1, l: 3.3 },
    eye: { x: 1.22, y: 0.18, r: 0.64, iris: '#4a2a18', big: 0.82 },
    brow: 0.95,
    nose: { y: -0.42, w: 0.66, h: 0.5, d: 0.45, kind: 'button', c: '#2a2029' },
    mouth: { y: -1.2, w: 0.7, tongue: true },
    blush: { x: 1.9, y: -0.78, c: '#ef9f7f' },
    marks: (M) => [
      M.blob('muzzle', '#fbe6c6', [
        [0, 0.02],
        [0.62, -0.12],
        [1.15, -0.45],
        [1.62, -1.1],
        [1.35, -1.9],
        [0.7, -2.35],
        [0, -2.5],
        [-0.7, -2.35],
        [-1.35, -1.9],
        [-1.62, -1.1],
        [-1.15, -0.45],
        [-0.62, -0.12],
      ]),
    ],
    tail: { r: [0.42, 0.56, 0.78, 0.94, 0.88, 0.5], l: 5.4, tip: 0.2, kind: 'plume' },
    feet: {
      heel: 0.48,
      back: 0.24,
      step: [0.6, 0.6, 0.72, 0.16],
      toes: [
        [0.5, 1.14, 0.35],
        [0, 1.3, 0.37],
        [-0.5, 1.14, 0.35],
      ],
      ball: [0, 0.3, 0.44, 0.4],
    },
  },
  tako: {
    name: 'Tako',
    build: 'tako',
    air: [
      [4.7, -0.5],
      [4.3, 1.7],
    ],
    hat: 2.1,
    tako: 1,
    fur: '#0c322c',
    dark: '#061a17',
    shade: '#08241f',
    light: '#3f6b63',
    belly: '#0c322c',
    bellyShade: '#08241f',
    pad: '#8fb7ad',
    line: '#061a17',
    hip: 2.5,
    rp: 1.66,
    rb: 1.6,
    rc: 1.58,
    rn: 1.4,
    spine: 2.0,
    neck: 0.5,
    up: 2.55,
    sw: 1.42,
    sh: -0.05,
    hw: 0.9,
    arm: { u: 1.8, f: 1.7, r: [0.72, 0.57, 0.46] },
    hand: 0.86,
    leg: { t: 1.0, s: 0.9, r: [1, 0.8, 0.6] },
    foot: { l: 1.5, w: 0.6, h: 0.4 },
    a: 3.15,
    b: 3.0,
    c: 2.9,
    chinY: -2.35,
    skull: [
      [0, 0.45, 0, 3.12, 2.95, 2.9],
      [0, -0.95, 0.15, 2.72, 1.65, 2.45],
    ],
    ears: { kind: 'none', x: 3.0, y: 0, z: 0 },
    eye: { x: 1.38, y: 0.02, r: 0.74, iris: '#5b4636' },
    brow: 1.04,
    nose: { y: -0.5, w: 0, h: 0, d: 0, kind: 'none', c: INK },
    mouth: { y: -1.05, w: 0.66 },
    blush: { x: 2.05, y: -0.88, c: '#f1919b' },
    marks: (M) =>
      M.spots([
        [0.95, 2.25, 0.27],
        [1.62, 1.72, 0.18],
        [0.55, 1.62, 0.13],
        [-1.72, 1.7, 0.2],
        [2.12, 1.05, 0.13],
        [-1.1, 2.4, 0.13],
      ]),
  },
};
// Hands: how thick the wrist is and how big the hand. A hand is always wider than its wrist, or every arm would end in a stump.
for (const [k, wrist, hand] of [
  ['koala', 0.54, 1.16],
  ['quoll', 0.42, 1.02],
  ['quokka', 0.36, 0.96],
  ['wallaby', 0.32, 0.94],
  ['cat', 0.41, 0.98],
  ['cavoodle', 0.56, 1.06],
]) {
  CAST[k].arm.r[2] = wrist;
  CAST[k].hand = hand;
}

// ── the skeleton ─────────────────────────────────────────────────────────────
// A pose is where the hips, chest, head, hands and feet go. The same joints feed the flat drawing and the
// 3D figure. Arms and legs find their own elbows and knees, whatever the animal's proportions are.
const Rig = (() => {
  const { frame, aim, at, dir, into, unit, cross, hyp, WORLD, clamp01 } = Sculpt;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
    mid = (a, b, t = 0.5) => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t,
    ],
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const RAD = Math.PI / 180,
    // How high the ankle stands over a flat foot, as a share of the height in the cast list.
    ANKLE = 0.95;
  /** Turn a point about the line towards the viewer through c. Positive is clockwise on the page. */
  const spin = (p, c, deg) => {
    const a = -deg * RAD,
      s = Math.sin(a),
      k = Math.cos(a),
      x = p[0] - c[0],
      y = p[1] - c[1];
    return [c[0] + x * k - y * s, c[1] + x * s + y * k, p[2]];
  };
  const spinFrame = (f, c, deg) =>
    deg
      ? [
          ...spin([f[0], f[1], f[2]], [0, 0, 0], deg),
          ...spin([f[3], f[4], f[5]], [0, 0, 0], deg),
          ...spin([f[6], f[7], f[8]], [0, 0, 0], deg),
          ...spin([f[9], f[10], f[11]], c, deg),
        ]
      : f;

  // Arms. `to` is measured from the shoulder in arm lengths: outwards, up, forwards. `at` names a place on
  // the animal instead, with a nudge in units. `up` is the way the hand points and `palm` the way it faces.
  const ARM = {
    tucked: {
      to: [0.04, -0.32, -0.89],
      pole: [0.94, -0.6, 0.1],
      up: [-0.38, -0.15, -1],
      palm: [-1, 0.05, 0.1],
      hand: 'paw',
    },
    rest: {
      to: [0.3, -0.62, 0.44],
      pole: [1, -0.1, -0.4],
      up: [-0.2, -1, 0.35],
      palm: [-0.5, 0, -1],
      hand: 'paw',
    },
    loose: {
      to: [0.42, -0.8, 0.12],
      pole: [1, 0, -0.6],
      up: [0.35, -1, 0.1],
      palm: [-0.8, 0, -0.5],
      hand: 'paw',
    },
    away: {
      to: [0.5, -0.8, 0.02],
      pole: [0.8, 0.5, -1],
      up: [0.75, -0.75, 0.1],
      palm: [-0.2, -0.8, -0.4],
      hand: 'paw',
    },
    trail: {
      to: [0.6, -0.62, -0.32],
      pole: [0.8, 0.3, -1],
      up: [0.75, -0.7, -0.2],
      palm: [0, -0.8, -0.4],
      hand: 'paw',
    },
    flick: {
      to: [0.76, -0.3, 0.25],
      pole: [0.5, 0.1, -1],
      up: [0.95, 0.3, 0.1],
      palm: [0, -1, 0.3],
      hand: 'open',
    },
    paws: {
      at: 'paws',
      pole: [1, -0.5, -0.3],
      up: [-0.3, -0.75, 0.6],
      palm: [0, -0.5, -1],
      hand: 'paw',
    },
    belly: {
      at: 'belly',
      pole: [1, -0.1, -0.1],
      up: [-1, -0.1, 0.15],
      palm: [0, 0, -1],
      hand: 'paw',
    },
    wave: {
      at: 'beside',
      pole: [0.8, -1, -0.1],
      up: [0.34, 1, 0.05],
      palm: [0, 0.05, 1],
      hand: 'open',
    },
    high: {
      at: 'above',
      pole: [1, -0.4, -0.2],
      up: [0.36, 1, 0.05],
      palm: [0, 0, 1],
      hand: 'open',
    },
    cheer: { at: 'above', pole: [1, -0.4, -0.2], up: [0.2, 1, 0], palm: [0, 0, 1], hand: 'fist' },
    out: {
      to: [0.94, 0.02, 0.28],
      pole: [0.2, -1, -0.3],
      up: [0.92, 0.42, 0.2],
      palm: [-0.1, 0.35, 1],
      hand: 'open',
    },
    fling: {
      to: [0.88, 0.4, 0.16],
      pole: [0.2, -1, -0.3],
      up: [0.75, 0.8, 0],
      palm: [-0.1, 0.1, 1],
      hand: 'open',
    },
    shrug: {
      to: [0.76, -0.2, 0.46],
      pole: [0.35, -1, -0.7],
      up: [0.95, 0.32, 0.25],
      palm: [-0.15, 0.85, 0.6],
      hand: 'open',
    },
    offer: {
      to: [0.92, -0.24, 0.36],
      pole: [0.4, -1, -0.2],
      up: [0.92, 0.2, 0.35],
      palm: [-0.1, 1, 0.45],
      hand: 'open',
    },
    point: {
      to: [0.8, 0.2, 0.68],
      pole: [0.3, -1, -0.2],
      up: [0.96, 0.22, 0.15],
      palm: [0, -0.5, 1],
      hand: 'point',
    },
    'point-up': {
      at: 'beside',
      pole: [0.9, -1, 0],
      up: [0.2, 1, 0.1],
      palm: [0, 0, 1],
      hand: 'point',
    },
    'point-you': {
      to: [0.42, 0.08, 0.9],
      pole: [0.8, -1, 0],
      up: [0.12, 0.2, 1],
      palm: [0, -1, 0.2],
      hand: 'point',
    },
    thumb: {
      to: [0.88, -0.1, 0.5],
      pole: [0.7, -1, -0.1],
      up: [0.14, 1, 0.1],
      palm: [-0.25, 0, 1],
      hand: 'thumb',
    },
    fist: {
      to: [0.6, 0.1, 0.62],
      pole: [0.8, -1, -0.1],
      up: [0.1, 1, 0.2],
      palm: [0, 0, 1],
      hand: 'fist',
    },
    flex: {
      to: [0.62, 0.3, 0.25],
      pole: [1, -0.45, 0],
      up: [-0.15, 1, 0],
      palm: [-0.7, 0, 0.7],
      hand: 'fist',
    },
    hip: {
      at: 'hip',
      pole: [1, 0, -0.25],
      up: [-0.8, -0.5, 0.45],
      palm: [-0.7, 0.3, -0.6],
      hand: 'paw',
    },
    chin: {
      at: 'chin',
      pole: [0.9, -1, 0.3],
      up: [-0.35, 1, 0.1],
      palm: [0.1, 0, -1],
      hand: 'paw',
    },
    cheek: {
      at: 'cheek',
      pole: [1, -0.8, 0.2],
      up: [-0.25, 1, 0.1],
      palm: [-0.8, 0, -0.5],
      hand: 'paw',
    },
    brow: {
      at: 'brow',
      pole: [1, -0.2, 0.4],
      up: [-0.95, 0.3, 0],
      palm: [0, -0.1, -1],
      hand: 'open',
      tip: 'slap',
    },
    ear: { at: 'ear', pole: [1, -0.6, 0], up: [-0.18, 1, 0], palm: [-0.35, 0, 1], hand: 'open' },
    mouth: {
      at: 'mouth',
      pole: [1, -0.5, 0.2],
      up: [-0.75, 0.75, -0.1],
      palm: [0, 0, -1],
      hand: 'paw',
    },
    chest: {
      at: 'chest',
      pole: [1, -0.6, 0.1],
      up: [-1, 0.32, 0.1],
      palm: [0, 0, -1],
      hand: 'paw',
    },
    heart: {
      at: 'heart',
      pole: [1, -0.4, 0.1],
      up: [-0.55, 0.85, 0],
      palm: [0, 0, -1],
      hand: 'paw',
    },
    fold: {
      at: 'fold',
      pole: [1, -0.35, 0.6],
      up: [-1, 0.16, -0.12],
      palm: [0, 0, -1],
      hand: 'paw',
    },
    guard: {
      at: 'guard',
      pole: [0.8, -1, 0],
      up: [-0.1, 1, 0.1],
      palm: [0.7, 0, 0.7],
      hand: 'fist',
    },
    punch: {
      to: [1.04, 0.12, 0.52],
      pole: [0.6, -0.8, 0],
      up: [0.9, 0.2, 0.5],
      palm: [-0.3, -0.5, 0.8],
      hand: 'fist',
    },
    hold: {
      to: [0.66, -0.2, 0.62],
      pole: [0.8, -1, -0.1],
      up: [0, 1, 0.05],
      palm: [-0.2, 0, 1],
      hand: 'grip',
    },
    selfie: {
      to: [0.8, 0.5, 0.42],
      pole: [0.6, -1, 0],
      up: [0.05, 1, 0.1],
      palm: [-0.5, 0, 1],
      hand: 'grip',
    },
    type: {
      to: [0.02, -0.52, 0.8],
      pole: [1, -0.2, -0.3],
      up: [-0.3, -0.2, 1],
      palm: [0, -1, 0],
      hand: 'paw',
    },
    sides: {
      to: [0.3, -0.36, 0.8],
      pole: [1, -0.5, -0.2],
      up: [-0.1, 0.2, 1],
      palm: [-1, 0, 0],
      hand: 'paw',
    },
    'swing-f': {
      to: [0.3, 0.1, 0.8],
      pole: [0.5, -1, -0.2],
      up: [-0.1, 1, 0.35],
      palm: [-1, 0, 0],
      hand: 'fist',
    },
    stride: {
      to: [0.1, 0.16, 0.92],
      pole: [0.6, -1, 0],
      up: [-0.05, 1, 0.3],
      palm: [-1, 0, 0.3],
      hand: 'fist',
    },
    balance: {
      to: [0.88, 0.12, -0.2],
      pole: [0.2, -1, -0.5],
      up: [0.7, 0.7, -0.1],
      palm: [0, -0.2, 1],
      hand: 'fist',
    },
    'swing-b': {
      to: [0.62, -0.3, -0.5],
      pole: [0.5, 0.5, -1],
      up: [0.3, -0.75, -0.2],
      palm: [-1, 0, 0],
      hand: 'fist',
    },
    prop: {
      at: 'ground',
      pole: [0.6, 0.6, -1],
      up: [0.8, -0.12, 0.45],
      palm: [0, -1, -0.7],
      hand: 'paw',
    },
    lap: {
      at: 'lap',
      pole: [1, -0.1, -0.4],
      up: [-0.35, -0.6, 0.7],
      palm: [0, -1, 0.1],
      hand: 'paw',
    },
    knees: {
      at: 'knee',
      pole: [1, 0, -0.4],
      up: [0.1, -0.5, 0.85],
      palm: [0, -1, 0.1],
      hand: 'paw',
    },
    floor: {
      at: 'floor',
      pole: [1, 0.3, -0.5],
      up: [0.0, -0.12, 1],
      palm: [0, -1, 0],
      hand: 'paw',
    },
    ahead: { at: 'ahead', pole: [0.6, 0, 1], up: [0, 1, 0], palm: [0, 0, 1], hand: 'paw' },
    cape: { at: 'sky', pole: [1, -0.5, -0.1], up: [0.42, 1, 0.1], palm: [0, 0, 1], hand: 'fist' },
    edge: {
      at: 'edge',
      pole: [1, -0.7, -0.1],
      up: [-0.12, 1, 0.1],
      palm: [-1, 0, 0.1],
      hand: 'clasp',
    },
    keys: {
      at: 'keys',
      pole: [1, -0.2, -0.3],
      up: [-0.4, -0.15, 1],
      palm: [0, -1, 0],
      hand: 'paw',
    },
    five: {
      at: 'five',
      pole: [0.9, -1, -0.1],
      up: [0.16, 1, 0.12],
      palm: [0.25, 0.05, 1],
      hand: 'open',
    },
    lift: {
      to: [0.72, 0.42, 0.44],
      pole: [0.8, -1, -0.1],
      up: [0.1, 1, 0.05],
      palm: [-0.2, 0, 1],
      hand: 'grip',
    },
    horn: { at: 'horn', pole: [1, -0.9, 0], up: [-0.1, 1, 0.1], palm: [-0.3, 0, 1], hand: 'grip' },
    creep: {
      at: 'creep',
      pole: [0.9, -0.5, -0.4],
      up: [-0.1, -0.8, 0.7],
      palm: [0, -0.5, -1],
      hand: 'paw',
    },
    back: {
      at: 'rear',
      pole: [1, 0.2, -0.2],
      up: [-0.8, -0.5, -0.2],
      palm: [0, 0, 1],
      hand: 'paw',
    },
    // Only an octopus has arms that do these.
    sway: {
      to: [0.68, -0.62, 0.14],
      pole: [1, 0.3, -0.4],
      up: [0.6, -0.8, 0.1],
      palm: [0, 0, 1],
      hand: 'paw',
    },
    lilt: {
      to: [0.86, -0.3, 0.2],
      pole: [0.3, 0.8, -0.3],
      up: [0.98, -0.2, 0.1],
      palm: [0, 0, 1],
      hand: 'paw',
    },
    limp: {
      to: [0.26, -0.96, 0.26],
      pole: [1, 0.2, -0.2],
      up: [0.22, -1, 0.16],
      palm: [-1, 0, 0.2],
      hand: 'point',
    },
    float: {
      to: [0.84, -0.3, 0.46],
      pole: [0.6, -1, -0.2],
      up: [0.5, 0.86, 0.1],
      palm: [0, 0, 1],
      hand: 'paw',
    },
    ahoy: {
      to: [0.34, 0.62, 0.72],
      pole: [0.8, -0.8, 0.1],
      up: [0.2, -0.1, 1],
      palm: [0, -1, -0.1],
      hand: 'paw',
    },
    zen: {
      at: 'knee',
      pole: [1, -0.1, -0.3],
      up: [0.35, -0.1, 0.9],
      palm: [0, 1, 0.2],
      hand: 'open',
    },
  };

  // Things held in both hands: [arms, half width, height, how far in front, nod].
  const TWO = {
    book: ['edge', 1.75, 0.3, 1.15, -14],
    laptop: ['keys', 1.8, -0.55, 1.25, -4],
    heart: ['edge', 1.42, 0.05, 0.85, 0],
    gift: ['edge', 1.42, -0.1, 1.45, 0],
    sign: ['edge', 2.55, -0.35, 1.0, 0],
  };
  // Things held in one hand, and how the arm carries them.
  const ONE = {
    lollipop: 'hold',
    tea: 'hold',
    phone: 'hold',
    balloon: 'hold',
    magnifier: 'hold',
    'gum-leaves': 'hold',
    trophy: 'lift',
    megaphone: 'horn',
  };
  const FREE = [
    'sway',
    'lilt',
    'limp',
    'float',
    'ahoy',
    'rest',
    'loose',
    'away',
    'trail',
    'paws',
    'belly',
    'hip',
    'lap',
    'knees',
    'back',
    'swing-b',
    'prop',
    'floor',
    'fold',
    'chest',
  ];
  /** The arms of a pose once something is in hand, and which hand has the thing: 0, 1, or 2 for both. */
  function grab(pose, prop) {
    const a = [...pose.a],
      ready = a.findIndex((n) => n === 'hold' || n === 'selfie' || n === 'lift');
    // On the lap one hand steadies the screen and the other types. Standing, both hands carry the laptop by its edges.
    if (TWO[prop])
      return {
        arms:
          prop === 'laptop' ? ['edge', pose.sit ? 'keys' : 'edge'] : [TWO[prop][0], TWO[prop][0]],
        holds: 2,
      };
    if (!ONE[prop])
      return {
        arms: a.map((n) => (n === 'hold' ? 'loose' : n === 'selfie' ? 'wave' : n)),
        holds: -1,
      };
    // A megaphone goes to the mouth even where the pose would hold a thing out.
    if (ready >= 0)
      return {
        arms: prop === 'megaphone' ? a.map((n, i) => (i === ready ? 'horn' : n)) : a,
        holds: ready,
      };
    const i = FREE.includes(a[0]) || !FREE.includes(a[1]) ? 0 : 1;
    a[i] = ONE[prop];
    return { arms: a, holds: i };
  }

  // Feet. x is outwards from the hip, z forwards, y the ankle above the ground, all in leg lengths. `toe`
  // turns the foot out, `tip` lifts the toes, `up` marks a sole that faces the viewer.
  const STAND = [
    { x: 0.12, toe: 18 },
    { x: 0.12, toe: 18 },
  ];
  const SIT = [
    { x: 0.86, y: 0.02, z: 0.86, toe: 26, tip: 78, knee: [0.9, 0.7, 0.3] },
    { x: 0.86, y: 0.02, z: 0.86, toe: 26, tip: 78, knee: [0.9, 0.7, 0.3] },
  ];
  // `hips` moves the weight over one foot, `pel` and `spine` are [towards the left, turn, bend forward] and
  // `head` is [turn, nod, tilt]. Each pose is one curve from the toes to the ears, pushed well past comfortable.
  const POSE = {
    idle: {
      a: ['loose', 'rest'],
      face: 'friendly',
      hips: [0.42, 0],
      pel: [7, 4, 0],
      spine: [-15, -4, 0],
      head: [3, 0, 8],
      f: [
        { x: 0.3, toe: 34, z: 0.12 },
        { x: -0.02, toe: 12 },
      ],
    },
    waving: {
      a: ['away', 'wave'],
      face: 'happy',
      hips: [-0.5, 0],
      pel: [10, 6, 0],
      spine: [-24, 0, -3],
      head: [6, -2, 4],
      f: [
        { x: 0.0, toe: 14 },
        { x: 0.5, toe: 36, z: 0.15 },
      ],
      tail: 'happy',
    },
    'thumbs-up': {
      a: ['hip', 'thumb'],
      face: 'wink',
      hips: [-0.45, 0],
      pel: [-7, 14, 0],
      spine: [17, 8, -7],
      head: [10, -4, 11],
      f: [
        { x: -0.02, toe: 10 },
        { x: 0.46, toe: 38, z: 0.2 },
      ],
      tail: 'happy',
    },
    welcoming: {
      a: ['fling', 'out'],
      face: 'happy',
      hips: [0.35, 0],
      pel: [-7, 0, 0],
      spine: [15, 0, -8],
      head: [0, -6, -8],
      f: [
        { x: 0.42, toe: 34, z: 0.2 },
        { x: 0.06, toe: 20 },
      ],
      tail: 'happy',
    },
    pointing: {
      a: ['trail', 'point'],
      face: 'happy',
      hips: [0.5, 0],
      crouch: 0.93,
      pel: [-5, 24, 2],
      spine: [-13, 14, 3],
      head: [22, -2, 2],
      look: 'right',
      f: [
        { x: 0.62, toe: 6, z: -0.06 },
        { x: 0.4, toe: 42, z: 0.02 },
      ],
    },
    cheering: {
      a: ['cheer', 'cheer'],
      face: 'joyful',
      hips: [-0.3, 0],
      pel: [6, 0, -4],
      spine: [-13, 0, -12],
      head: [0, -13, 6],
      up: 0.06,
      f: [
        { x: 0.34, toe: 30 },
        { x: 0.52, toe: 38 },
      ],
      tail: 'happy',
    },
    thinking: {
      a: ['fold', 'chin'],
      face: 'curious',
      hips: [0.45, 0],
      pel: [8, -6, 0],
      spine: [-15, -8, 4],
      head: [-10, -4, 13],
      look: 'up',
      f: [
        { x: 0.42, toe: 36, z: 0.22 },
        { x: -0.04, toe: 12 },
      ],
    },
    shrugging: {
      a: ['shrug', 'shrug'],
      face: 'sceptical',
      hips: [-0.25, 0],
      crouch: 0.95,
      pel: [5, 0, 0],
      spine: [-9, 0, 5],
      head: [0, 3, 17],
      raise: 0.5,
      f: [
        { x: 0.12, toe: 4 },
        { x: 0.3, toe: 6 },
      ],
    },
    proud: {
      a: ['hip', 'hip'],
      face: 'proud',
      hips: [0.3, 0.1],
      pel: [4, 12, -6],
      spine: [-9, 4, -18],
      head: [12, -14, -5],
      f: [
        { x: 0.5, toe: 36, z: 0.1 },
        { x: 0.2, toe: 30 },
      ],
      tail: 'happy',
    },
    bowing: {
      a: ['belly', 'back'],
      face: 'content',
      yaw: 44,
      pel: [0, 0, 24],
      spine: [0, 0, 36],
      hips: [0, -0.7],
      head: [18, 26, 8],
      f: [
        { x: 0.0, toe: 0, z: 0.36 },
        { x: 0.1, toe: 24, z: -0.34 },
      ],
      look: 'down',
    },
    listening: {
      a: ['away', 'ear'],
      face: 'attentive',
      hips: [-0.45, 0],
      pel: [6, 0, 2],
      spine: [-24, -4, 8],
      head: [-18, 0, 15],
      look: 'right',
      f: [
        { x: 0.0, toe: 12 },
        { x: 0.52, toe: 34, z: 0.1 },
      ],
    },
    seated: {
      sit: 1,
      a: ['knees', 'floor'],
      face: 'friendly',
      pel: [-4, 0, 0],
      spine: [9, 0, -2],
      head: [2, 0, 7],
      f: SIT,
    },
    jumping: {
      a: ['fling', 'high'],
      face: 'laughing',
      air: 1.7,
      pel: [10, 0, 6],
      spine: [-18, 6, -12],
      head: [4, -8, 10],
      f: [
        { x: 0.52, y: 0.3, z: -0.62, tip: -52, toe: 22 },
        { x: 0.74, y: 0.5, z: 0.35, tip: 34, toe: 34, knee: [0.8, 1, 0.8] },
      ],
      tail: 'fly',
      ears: 'fly',
    },
    celebrating: {
      a: ['high', 'high'],
      face: 'starstruck',
      hips: [0.5, 0],
      pel: [-10, 0, 0],
      spine: [20, 0, -12],
      head: [-4, -10, -8],
      up: 0.05,
      f: [
        { x: 0.56, y: 0.5, z: 0.35, tip: 18, toe: 34, knee: [1, 1, 0.7] },
        { x: -0.1, toe: 16 },
      ],
      tail: 'happy',
      ears: 'fly',
    },
    reading: {
      sit: 1,
      a: ['sides', 'sides'],
      face: 'focused',
      prop: 'book',
      pel: [4, 0, 2],
      spine: [-8, 0, 12],
      head: [0, 12, 7],
      look: 'down',
      f: SIT,
    },
    laptop: {
      sit: 1,
      a: ['type', 'type'],
      face: 'focused',
      prop: 'laptop',
      spine: [4, 0, 12],
      head: [0, 10, -5],
      look: 'down',
      f: SIT,
    },
    tea: {
      a: ['hold', 'hip'],
      face: 'happy',
      prop: 'tea',
      hips: [0.42, 0],
      pel: [-7, 0, 0],
      spine: [17, -6, -3],
      head: [-8, 2, -10],
      f: [
        { x: 0.46, toe: 34, z: 0.2 },
        { x: -0.04, toe: 12 },
      ],
      tail: 'happy',
    },
    phone: {
      a: ['hold', 'cheek'],
      face: 'surprised',
      prop: 'phone',
      hips: [-0.3, 0],
      pel: [6, -6, 0],
      spine: [-12, -10, 8],
      head: [-12, 6, -8],
      look: 'left',
      f: [
        { x: 0.08, toe: 4 },
        { x: 0.3, toe: 2 },
      ],
    },
    // Poses with the whole body in them.
    running: {
      a: ['swing-b', 'stride'],
      face: 'happy',
      yaw: 58,
      air: 0.5,
      pel: [0, 0, 18],
      spine: [0, 0, 16],
      head: [28, 0, 5],
      look: 'right',
      f: [
        { x: 0.02, y: 0.42, z: 1.15, tip: 28, toe: 0, knee: [0.1, 0.9, 1] },
        { x: -0.1, y: 0.42, z: -1.55, tip: -66, toe: 0 },
      ],
      tail: 'fly',
      ears: 'fly',
    },
    leaping: {
      a: ['swing-b', 'cape'],
      face: 'joyful',
      yaw: 34,
      air: 2.0,
      pel: [0, 0, 26],
      spine: [0, 0, 8],
      head: [22, -6, 3],
      look: 'right',
      f: [
        { x: 0.05, y: 0.38, z: -1.05, tip: -70, toe: 2 },
        { x: 0.1, y: 0.75, z: 0.75, tip: 14, toe: 6, knee: [0.2, 1, 0.9] },
      ],
      tail: 'fly',
      ears: 'fly',
    },
    dancing: {
      a: ['flick', 'high'],
      face: 'joyful',
      hips: [-0.62, 0],
      crouch: 0.95,
      pel: [-15, -14, 0],
      spine: [32, 10, -4],
      head: [-6, -4, -12],
      f: [
        { x: 0.0, toe: 34 },
        { x: 0.3, y: 0.14, z: 0.25, tip: -30, toe: -12 },
      ],
      tail: 'happy',
      ears: 'fly',
    },
    presenting: {
      a: ['belly', 'offer'],
      face: 'happy',
      hips: [0.4, 0],
      pel: [8, 6, 0],
      spine: [13, -4, 0],
      head: [12, 2, 10],
      f: [
        { x: 0.0, toe: 16 },
        { x: 0.46, toe: 44, z: 0.05 },
      ],
    },
    'high-five': {
      a: ['trail', 'five'],
      face: 'joyful',
      hips: [0.25, 0],
      pel: [-3, 22, 6],
      spine: [-14, 16, 2],
      head: [16, -4, 4],
      look: 'right',
      up: 0.04,
      f: [
        { x: 0.3, y: 0.08, z: -0.5, toe: 12, tip: -26 },
        { x: 0.22, z: 0.4, toe: 24 },
      ],
      tail: 'happy',
    },
    'arms-folded': {
      a: ['fold', 'fold'],
      face: 'unimpressed',
      hips: [0.42, 0],
      pel: [7, -10, 0],
      spine: [-13, -8, -9],
      head: [-14, -3, -6],
      raise: 0.24,
      f: [
        { x: 0.5, toe: 42, z: 0.3 },
        { x: -0.04, toe: 12 },
      ],
    },
    facepalm: {
      a: ['away', 'brow'],
      face: 'embarrassed',
      hips: [-0.3, 0],
      crouch: 0.93,
      pel: [7, 0, 8],
      spine: [-13, 0, 22],
      head: [-6, 14, 14],
      look: 'down',
      f: [
        { x: 0.06, toe: -4 },
        { x: 0.28, toe: -8 },
      ],
      tail: 'low',
      ears: 'back',
    },
    grateful: {
      a: ['heart', 'heart'],
      face: 'content',
      hips: [-0.3, 0],
      crouch: 0.94,
      pel: [6, 0, 2],
      spine: [-13, 0, 12],
      head: [0, 8, 16],
      raise: 0.12,
      f: [
        { x: 0.0, toe: -6 },
        { x: 0.2, toe: -12 },
      ],
      tail: 'happy',
    },
    giggling: {
      a: ['belly', 'mouth'],
      face: 'content',
      hips: [0.3, 0],
      crouch: 0.95,
      pel: [-6, 6, 6],
      spine: [16, 0, 16],
      head: [-4, 6, -14],
      raise: 0.3,
      f: [
        { x: 0.3, y: 0.34, z: -0.3, tip: -44, toe: -10 },
        { x: -0.1, toe: -4 },
      ],
    },
    sneaking: {
      a: ['creep', 'creep'],
      face: 'cheeky',
      yaw: 48,
      crouch: 0.84,
      hips: [0, -0.4],
      pel: [0, 0, 26],
      spine: [0, 0, 24],
      head: [16, 4, 4],
      look: 'right',
      f: [
        { x: 0.1, y: 0.14, z: -0.75, tip: -34, toe: 8 },
        { x: 0.02, y: 0.14, z: 0.8, tip: -26, toe: 4, knee: [0.2, 1, 0.8] },
      ],
      tail: 'low',
      ears: 'back',
    },
    superhero: {
      a: ['hip', 'cape'],
      face: 'determined',
      wear: 'cape',
      hips: [-0.15, 0],
      pel: [-3, 10, -4],
      spine: [-9, 6, -12],
      head: [14, -14, 2],
      look: 'right',
      f: [
        { x: 0.66, toe: 40 },
        { x: 0.24, toe: 30, z: 0.2 },
      ],
      ears: 'fly',
    },
    boxing: {
      a: ['guard', 'punch'],
      face: 'determined',
      yaw: 24,
      crouch: 0.9,
      hips: [0.3, 0],
      pel: [-4, 10, 8],
      spine: [-10, 14, 10],
      head: [10, 5, 4],
      f: [
        { x: 0.5, z: -0.6, toe: 36 },
        { x: 0.3, z: 0.6, toe: 14 },
      ],
    },
    selfie: {
      a: ['selfie', 'hip'],
      face: 'happy',
      prop: 'phone',
      hips: [0.45, 0],
      pel: [-8, 0, 0],
      spine: [16, -10, -5],
      head: [-10, -4, 10],
      look: 'left',
      f: [
        { x: 0.42, y: 0.1, z: -0.2, tip: -30, toe: 24 },
        { x: -0.06, toe: 8 },
      ],
      tail: 'happy',
    },
    meditating: {
      sit: 1,
      a: ['zen', 'zen'],
      face: 'content',
      spine: [0, 0, -5],
      head: [0, 0, 0],
      f: [
        { x: -0.14, y: 0.02, z: 1.0, toe: -74, tip: 8, knee: [1, 0.2, 0.2] },
        { x: 0.02, y: 0.02, z: 0.72, toe: -80, tip: 8, knee: [1, 0.2, 0.2] },
      ],
    },
    relaxing: {
      sit: 1,
      a: ['prop', 'prop'],
      face: 'content',
      pel: [-4, 8, -24],
      spine: [-6, 4, -6],
      head: [6, -6, 12],
      f: [
        { x: 0.3, y: 0.02, z: 1.0, toe: 16, tip: 74, knee: [0.6, 1, 0.2] },
        { x: 0.3, y: 0.0, z: 0.5, toe: 20, tip: 0, knee: [0.5, 1, 0.1] },
      ],
    },
    sleeping: {
      sit: 1,
      a: ['lap', 'lap'],
      face: 'asleep',
      accent: 'zzz',
      pel: [-3, 0, -4],
      spine: [-14, 0, 18],
      head: [6, 16, 22],
      f: SIT,
      tail: 'low',
      ears: 'back',
    },
    sad: {
      a: ['loose', 'loose'],
      face: 'sad',
      hips: [-0.2, 0],
      pel: [5, 0, 2],
      spine: [-8, 0, 22],
      head: [-6, 18, 9],
      look: 'down',
      drop: 0.35,
      f: [
        { x: 0.0, toe: -14 },
        { x: 0.14, toe: -20 },
      ],
      tail: 'low',
      ears: 'back',
    },
  };
  // What one animal does its own way.
  const HOP = {
    hop: 1,
    a: ['paws', 'paws'],
    yaw: 56,
    pel: [0, 0, 44],
    spine: [0, 0, -6],
    f: [
      { x: 0.0, y: 0.1, z: -1.0, tip: -64, toe: 2 },
      { x: 0.0, y: 0.22, z: -0.86, tip: -58, toe: 2 },
    ],
  };
  // A jump for joy with both knees up.
  const TUCK = {
    hop: 1,
    f: [
      { x: 0.3, y: 0.3, z: 0.5, tip: 26, toe: 24, knee: [0.8, 1, 0.6] },
      { x: 0.36, y: 0.44, z: 0.5, tip: 34, toe: 28, knee: [0.8, 1, 0.6] },
    ],
  };
  // Coming down, both feet reach ahead.
  const LAND = {
    ...HOP,
    pel: [0, 0, 20],
    spine: [0, 0, 6],
    f: [
      { x: 0, y: 0.5, z: 1.0, tip: 24, toe: 2, knee: [0.1, 1, 0.6] },
      { x: 0, y: 0.62, z: 1.1, tip: 28, toe: 2, knee: [0.1, 1, 0.6] },
    ],
  };
  // Both paws stay in front in a bow: arms this short reach the back only through the body.
  // Creeping: a foot this long stays flat under the haunch, for on its toes the heel would come out of the rump.
  const PROWL = {
    f: [
      { x: 0.3, z: -0.15, toe: 12 },
      { x: 0.02, y: 0.1, z: 0.9, tip: -16, toe: 4, knee: [0.2, 1, 0.8] },
    ],
  };
  const OWN = {
    // Lift the bill clear of the offered wing and leave the phone in sight.
    ibis: {
      idle: { a: ['tucked', 'tucked'], pel: [3, 23, 0], spine: [-6, -12, 0], head: [1, 0, 4] },
      presenting: { spine: [3, -4, 0], head: [7, -14, 6] },
      selfie: { head: [-4, -6, 7] },
      phone: { head: [-7, 2, -5] },
      waving: { head: [-6, -4, 4] },
    },
    wallaby: {
      jumping: TUCK,
      sneaking: PROWL,
      bowing: { a: ['chest', 'chest'] },
      boxing: {
        a: ['guard', 'punch'],
        yaw: 40,
        crouch: 0.92,
        hips: [0.2, -0.3],
        pel: [0, 6, -18],
        spine: [-6, 8, 4],
        f: [
          { x: 0.36, z: -0.1, toe: 30 },
          { x: 0.2, z: 0.62, toe: 10 },
        ],
      },
      idle: { a: ['paws', 'paws'] },
      running: { ...HOP, air: 0.9 },
      leaping: { ...LAND, air: 2.2 },
    },
    quokka: {
      jumping: TUCK,
      sneaking: PROWL,
      bowing: { a: ['chest', 'chest'] },
      idle: {
        a: ['paws', 'paws'],
        crouch: 0.94,
        hips: [0.34, -0.5],
        pel: [6, 4, 14],
        spine: [-12, -4, 12],
        f: [
          { x: 0.12, toe: 22, z: 0.12 },
          { x: 0.0, toe: 12, z: 0.04 },
        ],
      },
      running: { ...HOP, air: 0.7 },
      leaping: { ...LAND, air: 2.0 },
    },
    // A dog bows with its chest on the ground and its tail in the air.
    cavoodle: {
      bowing: {
        a: ['ahead', 'ahead'],
        yaw: 58,
        crouch: 0.98,
        hips: [0, -1.5],
        pel: [0, 0, 98],
        spine: [0, 0, 26],
        head: [22, -6, 12],
        f: [
          { x: 0.12, toe: 6, z: -0.42 },
          { x: 0.1, toe: 10, z: -0.42 },
        ],
        tail: 'happy',
      },
    },
    // Tako has a longer way to stretch, and arms that hang like tentacles.
    tako: {
      idle: { a: ['sway', 'lilt'] },
      waving: { a: ['sway', 'wave'] },
      cheering: { up: 0.5 },
      celebrating: { up: 0.45 },
      'high-five': { a: ['lilt', 'five'], up: 0.4 },
      dancing: { a: ['lilt', 'high'], crouch: 1, up: 0.3 },
      listening: { a: ['sway', 'ear'] },
      seated: { a: ['sway', 'sway'] },
      sleeping: { a: ['limp', 'fold'] },
      sad: { a: ['limp', 'limp'], crouch: 0.74 },
      facepalm: { a: ['limp', 'brow'], crouch: 0.84 },
      sneaking: { a: ['ahoy', 'ahoy'], crouch: 0.96 },
      meditating: { a: ['float', 'float'], sit: 0, air: 1.3, crouch: 0.8 },
      proud: { up: 0.1 },
      boxing: { crouch: 0.86 },
    },
    // A cat sleeps in a loaf, its cheek on its paws and its tail round it.
    cat: {
      sleeping: {
        a: ['floor', 'floor'],
        yaw: 48,
        pel: [0, 0, 68],
        spine: [0, 0, 34],
        head: [10, 3, 36],
        f: [
          { x: 0.1, z: 0.45, toe: 6, knee: [0.6, 1, 0.3] },
          { x: 0.1, z: 0.45, toe: 6, knee: [0.6, 1, 0.3] },
        ],
        tail: 'flat',
      },
    },
  };

  /** Bend a limb so its end lands on the mark; the middle joint falls towards `pole`. */
  function reach(a, b, U, F, pole) {
    const v = add(b, a, -1),
      far = hyp(v[0], v[1], v[2]) || 1e-6,
      u = v.map((c) => c / far),
      l = Math.max(Math.abs(U - F) + 0.12, Math.min((U + F) * 0.992, far)),
      x = (U * U - F * F + l * l) / (2 * l),
      h = Math.sqrt(Math.max(0, U * U - x * x)),
      k = dot(pole, u);
    let p = add(pole, u, -k);
    if (hyp(p[0], p[1], p[2]) < 1e-3) p = [0, 0, 1];
    p = unit(p);
    return { joint: add(add(a, u, x), p, h), end: add(a, u, l) };
  }

  /** Every joint of `sp` standing in pose P, in the figure's own space with the ground at y = 0. */
  function solve(sp, st) {
    const own = OWN[sp.build]?.[st.pose],
      // An animal may do a pose its own way: a wallaby hops where a cat runs. What the page asked of the arms wins.
      P = own
        ? {
            ...st.P,
            ...own,
            yaw: (own.yaw ?? POSE[st.pose].yaw ?? 0) + (st.P.yaw || 0) - (POSE[st.pose].yaw || 0),
          }
        : st.P,
      asked = own?.a ? st.arms.map((n, i) => (n === POSE[st.pose].a[i] ? own.a[i] : n)) : st.arms,
      leg = sp.leg.t + sp.leg.s,
      yaw = P.yaw || 0,
      foot = P.f || STAND,
      sit = P.sit ? 1 : 0,
      J = { sp, st, P };
    const root = frame(WORLD, 0, 0, 0, 0, yaw, 0),
      air = (P.air || 0) + (P.up || 0) * leg;
    const hipY = sit ? sp.rp * 0.93 : sp.hip * (P.crouch || 1) + air - (P.drop || 0) * 0.4;
    const hips = P.hips || [0, 0],
      pel = P.pel || [0, 0, 0],
      bend = P.spine || [0, 0, 0],
      sway = [hips[0], hipY, hips[1] - (sit ? 0.55 : 0)],
      pivot = at(root, sway[0], hipY * 0.55, 0);
    const tip = (f) => spinFrame(f, pivot, st.lean);
    J.pelvis = tip(frame(root, sway[0], sway[1], sway[2], pel[0], pel[1], pel[2]));
    const turned = frame(J.pelvis, 0, 0, 0, bend[0], bend[1], bend[2]),
      p0 = at(J.pelvis, 0, 0, 0),
      p1 = add(p0, dir(J.pelvis, 0, 1, 0), sp.spine * 0.5),
      p2 = add(p1, dir(turned, 0, 1, sp.bill ? 0.78 : 0), sp.spine * 0.5);
    J.chest = [...turned.slice(0, 9), ...p2];
    J.back = [p0, p1, p2];
    J.sway = sway;
    const nape = at(J.chest, 0, sp.neck + (P.raise ? -P.raise : 0), sp.bill ? 0.91 : 0.12),
      held = P.head || [0, 0, 0],
      // A face that is not the pose's own brings its own way of holding the head.
      bent = (st.face !== P.face && st.mood?.head) || [0, 0, 0],
      lean = held[2] + bent[2],
      // A tilt that would only undo the pose's own goes to the other side instead, or the head would stand upright.
      h = [
        held[0] + bent[0],
        held[1] + bent[1],
        Math.abs(lean) >= Math.abs(bent[2]) * 0.7
          ? lean
          : Math.max(-17, Math.min(17, held[2] - bent[2])),
      ],
      tilt = (h[2] || 0) + st.headTilt + st.lean * 0.6;
    // A drawn face keeps both eyes in view. The 3D figure may turn further.
    const keep = (own, more, most) =>
      st.flat
        ? Math.max(Math.min(own, -most * 0.8), Math.min(Math.max(own, most), own + more))
        : own + more;
    const skull = frame(
      [1, 0, 0, 0, 1, 0, 0, 0, 1, ...nape],
      0,
      0,
      0,
      -tilt,
      // A slight three-quarter turn shows the arc of a long bill even head on.
      keep(h[0] + (sp.bill ? (held[0] < -2 ? -14 : 14) : 0), st.headTurn || 0, sp.bill ? 34 : 26),
      keep(h[1], st.headNod || 0, 16)
    );
    const lift = unit(add(dir(skull, 0, 1, 0), dir(J.chest, 0, 1, 0), 0.7));
    J.head = [
      ...skull.slice(0, 9),
      ...add(add(nape, lift, sp.up), dir(skull, 0, 0, 1), 0.28 - (P.head?.[1] || 0) * 0.004),
    ];
    J.nape = nape;

    const two = TWO[st.prop];
    if (two) {
      const [, w, up, out, nod] = two;
      J.span = w;
      J.both =
        st.prop === 'laptop' && P.sit
          ? frame(root, sway[0] * 0.5, sp.rp * 0.95, sway[2] + sp.rp + 1.0, 0, 0, 0)
          : frame(
              J.chest,
              0,
              up - sp.rc * 0.62 - (sp.carry?.[0] || 0),
              sp.rc + out + (sp.carry?.[1] || 0),
              0,
              0,
              nod - (sp.carry?.[2] || 0)
            );
    }

    J.legs = [-1, 1].map((d, i) => {
      const F = foot[i],
        hip = at(
          J.pelvis,
          d * (sit ? Math.max(sp.hw, sp.rp * 0.62) : sp.hw),
          sit ? -sp.rp * 0.4 : -sp.rp * 0.36,
          sit ? 0.25 : 0.1
        ),
        base = at(root, sway[0] * (sit ? 1 : 0.15) + d * sp.hw, 0, sway[2] * (sit ? 1 : 0.15)),
        ankle = sp.foot.h * 0.95;
      // On tiptoe the heel stands as high as the foot is long, so the toes press on the ground and never go through.
      const lift = !P.air && !sit && F.tip < 0 ? Math.sin(-F.tip * RAD) * sp.foot.l * 0.8 : 0;
      let end = add(
        [base[0], ankle + (P.air || 0) + Math.max((F.y || 0) * leg, lift), base[2]],
        dir(root, d * F.x * leg, 0, (F.z || 0) * leg)
      );
      // Legs stretch a little in the air, or a round body would hide them.
      const knee = F.knee || [0.35, 0.1, 1],
        give = P.air ? 1 + 0.42 / Math.max(1, (sp.leg.t + sp.leg.s) / 1.9) : 1,
        r = reach(
          hip,
          end,
          sp.leg.t * give,
          sp.leg.s * give,
          dir(root, knee[0] * d, knee[1], knee[2])
        );
      // A planted foot stays on the ground even when the leg is a little short.
      if (!F.y && !P.air) r.end = [r.end[0], Math.min(r.end[1], ankle), r.end[2]];
      end = r.end;
      return {
        d,
        hip,
        knee: r.joint,
        ankle: end,
        foot: frame([...root.slice(0, 9), ...end], 0, 0, 0, 0, d * (F.toe || 0), -(F.tip || 0)),
        sole: (F.tip || 0) > 45,
      };
    });
    // Named places a hand can go.
    const front = (x, y) =>
      Math.max(
        ...sp.skull.map(
          ([a, b, c, r, q, e]) =>
            c + e * Math.sqrt(Math.max(0, 1 - ((x - a) / r) ** 2 - ((y - b) / q) ** 2))
        )
      );
    const place = (name, d) => {
      const H = J.head,
        C = J.chest,
        hand = sp.hand;
      if (name === 'hip') return at(J.pelvis, d * (sp.rp * 0.9 + 0.16), sp.rp * 0.12, sp.rp * 0.4);
      if (name === 'chin')
        return at(H, d * 0.5, sp.chinY - 0.3 * hand, front(0, sp.chinY * 0.8) * 0.8 + 0.1 * hand);
      if (name === 'cheek') return at(H, d * sp.a * 0.86, sp.chinY * 0.52, sp.c * 0.72);
      if (name === 'brow' && sp.tako)
        return at(H, d * 1.5, sp.eye.y - 0.1, front(1.5, sp.eye.y) + 0.46);
      if (name === 'brow')
        return at(H, d * 0.55, sp.eye.y + 0.34, front(0, sp.eye.y) + 0.36 * hand);
      // The hand goes behind the ear it cups, wherever this animal wears its ears.
      if (name === 'ear') {
        const e = sp.ears;
        return e.r
          ? at(
              H,
              d * (e.x + e.r[0] * 0.9 + 0.3),
              e.y + (e.kind === 'round' ? -0.3 : 0.1),
              e.z + 0.1
            )
          : at(
              H,
              d * (sp.a + (e.kind === 'drop' ? 1.05 : 0.62)),
              e.kind === 'drop' ? -0.35 : 0.55,
              e.kind === 'drop' ? 0.75 : 0.1
            );
      }
      if (name === 'mouth')
        return at(H, d * 0.42, sp.mouth.y + 0.1, front(0, sp.mouth.y) + 0.5 * hand);
      // Clear of the ears and the cheek fur: beside the head for a wave, over it for joy. It turns with the tilt of the head.
      if (name === 'beside' || name === 'above' || name === 'sky' || name === 'five') {
        const [x, y] =
            sp.air[name === 'sky' && sp.air[2] ? 2 : name === 'above' || name === 'sky' ? 1 : 0],
          far = name === 'sky' ? 1.1 : 0,
          T = frame([1, 0, 0, 0, 1, 0, 0, 0, 1, H[9], H[10], H[11]], 0, 0, 0, -tilt * 0.8);
        return at(T, d * (x + far), y + far + 0.72 * hand, name === 'five' ? 2.2 : 0.7);
      }
      if (name === 'paws') return at(C, d * 0.5, -1.0, sp.rc + 0.95);
      if (name === 'rear') return at(J.pelvis, d * 0.4, sp.rp * 0.4, -sp.rp - 0.2);
      if (name === 'belly') return at(C, d * 0.1, -sp.spine * 0.62, sp.rb + 0.35);
      if (name === 'guard')
        return at(
          frame([1, 0, 0, 0, 1, 0, 0, 0, 1, H[9], H[10], H[11]]),
          d * (sp.a * 0.62 + 0.2),
          sp.chinY + 0.1,
          sp.c + 0.35
        );
      if (name === 'creep') return at(C, d * 0.75, -0.55, sp.rc + 1.7);
      if (name === 'ground') {
        const g = at(root, sway[0] + d * (sp.rp + 1.5), 0.3 * hand, sway[2] - sp.rp * 0.4);
        return g;
      }
      if (name === 'floor') return at(root, sway[0] + d * 0.5, 0.3 * hand, sway[2] + sp.rp + 0.9);
      if (name === 'ahead') {
        const f = into(root, J.chest.slice(9));
        return at(root, f[0] + d * 0.8, 0.34 * hand, f[2] + 2.1);
      }
      if (name === 'lap') return at(root, sway[0] + d * 0.6, sp.rp * 0.75, sway[2] + sp.rp + 0.35);
      if (name === 'knee') {
        const g = J.legs[d < 0 ? 0 : 1];
        return add(g.knee, dir(root, 0, 1, 0.25), sp.leg.r[1] * 0.85);
      }
      if (name === 'chest') return at(C, d * 0.2, -0.75, sp.rc + 0.22);
      if (name === 'heart') return at(C, d * 0.34, -0.62, sp.rc + 0.3);
      // In front of the tummy, however round that is, or the forearms would sink into the coat.
      if (name === 'fold')
        return at(
          C,
          d * -0.5,
          d > 0 ? -0.95 : -1.3,
          Math.max(sp.rc + 0.42, sp.rc + (sp.rb - sp.rc) * Math.min(1, 1.9 / sp.spine) + 0.2) +
            (d > 0 ? 0.3 : 0)
        );
      // The mouthpiece goes to the mouth, and the hand is wherever that puts it.
      if (name === 'horn' && !sp.tako)
        return at(
          H,
          d * 1.32,
          sp.mouth.y - 0.84 - Figure.lift('megaphone', hand) + 0.26 * hand,
          Flat.faceOf(sp, J).z(0.42, sp.mouth.y) + 0.62
        );
      if (name === 'horn')
        return at(H, d * (sp.a * 0.62 + 0.25), sp.mouth.y - 0.75, sp.c * 0.92 + 0.5);
      if (name === 'edge') {
        const r = Figure.rim(J, st.prop, d);
        return at(r.f, d * (r.e + 0.36 * hand), r.y, r.z - 0.66 * hand);
      }
      if (name === 'keys') return at(J.both, d * 0.72, -0.3 + 0.36 * hand, -0.45);
      return at(C, d, 0, 1);
    };
    const names = asked;
    // A big head is a long way round and the ground is far down: these arms may stretch.
    const STRETCH = [
      'brow',
      'mouth',
      'cheek',
      'chin',
      'ear',
      'horn',
      'beside',
      'above',
      'sky',
      'five',
      'ground',
      'floor',
      'ahead',
      'knee',
      'lap',
      'guard',
    ];
    J.arms = [-1, 1].map((d, i) => {
      const A = ARM[names[i]] || ARM.rest,
        // A shoulder goes up with the arm.
        high = ['beside', 'five'].includes(A.at) ? 0.6 : A.at === 'above' || A.at === 'sky' ? 1 : 0,
        shoulder = at(
          J.chest,
          d * (sp.sw + high * 0.12),
          sp.sh + (P.raise || 0) + high * 0.34,
          0.05
        ),
        L = sp.arm.u + sp.arm.f,
        size = sp.hand,
        local = (v) => dir(J.chest, v[0] * d, v[1], v[2]);
      let up = unit(local(A.up)),
        palm = local(A.palm);
      // A phone shows its back to us, and so does the hand that has it.
      if (st.holds === i && st.prop === 'phone') palm = palm.map((v) => -v);
      // A hand that rests on the ground lies flat there, however far the back leans.
      if (A.at === 'ground' || A.at === 'floor') {
        up = unit([up[0], -0.12, up[2]]);
        palm = [0, -1, 0];
      }
      const turnBy = i ? st.farAngle : st.nearAngle;
      // Ears that hang are in the way of a raised hand, so it goes out round them.
      const wide =
        sp.ears.kind === 'drop' && !A.at && (A.to[1] > -0.1 || st.holds === i) && A.to[0] > 0.55
          ? 1.2
          : 1;
      let to = A.at
        ? add(place(A.at, d), up, -size * (A.at === 'edge' || A.at === 'keys' ? 0.42 : 0.72))
        : add(shoulder, local(wide > 1 ? [A.to[0] * wide, A.to[1], A.to[2] + 0.22] : A.to), L);
      let pole = local(A.pole);
      if (turnBy) {
        to = spin(to, shoulder, turnBy);
        up = spin(up, [0, 0, 0], turnBy);
        palm = spin(palm, [0, 0, 0], turnBy);
        pole = spin(pole, [0, 0, 0], turnBy);
      }
      if (!P.air) to[1] = Math.max(to[1], size * (0.4 - Math.min(0, up[1]) * 1.1));
      // A big head is a long way round: let the arm stretch a little to get to the face.
      const far = add(to, shoulder, -1),
        give =
          wide > 1
            ? 1.16
            : A.at === 'fold'
              ? 1.24
              : STRETCH.includes(A.at)
                ? Math.max(
                    1,
                    Math.min(
                      high ? 1.42 : 1.5,
                      hyp(far[0], far[1], far[2]) / ((sp.arm.u + sp.arm.f) * 0.94)
                    )
                  )
                : 1,
        U = sp.arm.u * give,
        V = sp.arm.f * give;
      let r = reach(shoulder, to, U, V, pole);
      // Ease the hand out of the head and the body, so nothing ends up inside anything.
      for (let n = 0; n < 6; n++) {
        const c = add(r.end, up, size * 0.55),
          push = ['edge', 'keys'].includes(A.at) ? null : clear(J, sp, c, size * 0.42, A.at);
        if (!push) break;
        to = add(r.end, push);
        r = reach(shoulder, to, U, V, pole);
      }
      // An elbow never stays inside the body: it swings out until it shows.
      for (let n = 0; n < 5; n++) {
        const push = trunk(J, sp, r.joint, sp.arm.r[1] * 0.35);
        if (!push) break;
        pole = add(pole, push, 0.9);
        r = reach(shoulder, to, U, V, pole);
      }
      const h = aim(r.end, up, palm);
      return {
        d,
        shoulder,
        elbow: r.joint,
        wrist: r.end,
        hand: h,
        kind: (sp.tako && A.tip) || A.hand,
        name: names[i],
        turned: turnBy,
      };
    });
    J.root = root;
    if (st.holds === 0 || st.holds === 1) {
      // What a hand holds stands up in the picture, leaning away from the body a little.
      const a = J.arms[st.holds],
        c = at(a.hand, 0, 0.46 * sp.hand, (st.prop === 'phone' ? 0.42 : 0.3) * sp.hand),
        lean =
          { lollipop: 10, balloon: 7, magnifier: 14, 'gum-leaves': 16, trophy: 4, phone: 6 }[
            st.prop
          ] || 0,
        turnBy = st.holds ? st.farAngle : st.nearAngle;
      J.held = spinFrame(
        frame([1, 0, 0, 0, 1, 0, 0, 0, 1, ...c], 0, 0, 0, -a.d * lean),
        c,
        turnBy * 0.85
      );
      J.holds = a.d;
    }
    if (sp.tako) {
      J.skirt = skirt(J, sp);
      // The shadow is as wide as what stands on the ground.
      const down = J.skirt.flatMap((q) => q.p.filter((v) => v[1] < v[3] * 1.5).map((v) => v[0]));
      if (down.length)
        J.legs = [Math.min(...down) + 0.7, Math.max(...down) - 0.7].map((x, i) => ({
          ...J.legs[i],
          ankle: [x, 0, 0],
        }));
    }
    // With an arm out or up on that side the tail sweeps out below it, so the tip never meets the arm.
    const side = ARM[P.a[1]],
      under =
        ['rest', 'happy', undefined].includes(P.tail) &&
        (side?.to
          ? side.to[0] >= 0.3 && side.to[1] >= -0.25
          : ['ear', 'horn', 'brow', 'mouth', 'cheek', 'beside', 'five'].includes(side?.at));
    J.tail = sp.tail
      ? tail(J, sp, under && TAIL[sp.tail.kind].under ? 'under' : P.tail || 'rest', st.tail)
      : null;
    return J;
  }
  // What a resting tentacle does: how steeply it runs at nine places from the root to the tip, in degrees. 0 is level, 90 is
  // straight up and past 180 it has curled over towards the root again.
  const REST = {
    plant: [-56, -40, -10, 0, 30, 80, 132, 184, 226],
    perk: [-50, -26, 4, 20, 50, 92, 138, 186, 226],
    raise: [-30, 8, 40, 64, 78, 98, 142, 196, 246],
    high: [-10, 26, 58, 76, 82, 84, 112, 170, 236],
    tap: [-52, -26, 8, 34, 44, 12, -34, -30, 34],
    flat: [-60, -48, -20, -4, 0, 0, 0, 4, 20],
    reach: [-48, -32, -12, 0, 0, 2, 26, 78, 140],
    tip: [-76, -86, -90, -88, -80, -64, -34, 10, 60],
    step: [-10, 18, 8, -34, -74, -70, -24, 40, 110],
    fling: [-30, -4, 16, 20, 4, -24, -44, -20, 50],
    drop: [-60, -50, -34, -16, 6, 46, 96, 150, 205],
    sole: [-36, -22, -6, 0, 20, 66, 92, 104, 128],
    table: [-8, 20, 24, 0, -50, -78, -40, 20, 90],
    lotus: [-44, -26, -6, 0, 6, 24, 64, 120, 190],
    stream: [-26, -16, -4, 6, 4, -8, -14, 16, 80],
    push: [-54, -56, -44, -22, 4, 26, 62, 106, 150],
    kick: [-36, -10, 14, 36, 62, 98, 142, 190, 236],
  };
  // The six of them in every pose: front, side and back, left before right. Each is [what it does, further round to the side,
  // turned as it runs, length], in degrees and as a share of the usual length. Two that only mirror each other are never both plain.
  const EIGHT = {
    idle: [
      ['plant', 0],
      ['plant', -6, 44],
      ['perk', 0],
      ['tap', 4, 0, 1.04],
      ['perk', 0],
      ['plant', 0],
    ],
    waving: [
      ['plant', -4],
      ['plant', 4],
      ['raise', 4],
      ['plant', 4],
      ['perk', 0],
      ['perk', 0],
    ],
    'thumbs-up': [
      ['plant', 0],
      ['plant', 0],
      ['plant', 0],
      ['raise', 0, 0, 1.05],
      ['perk', 0],
      ['plant', 0],
    ],
    welcoming: [
      ['plant', 8],
      ['plant', 8],
      ['raise', 0, 0, 1.1],
      ['raise', 0, 0, 1.02],
      ['perk', 0],
      ['perk', 0],
    ],
    pointing: [
      ['plant', -10],
      ['reach', 16, 26],
      ['reach', -4, 0, 1.24],
      ['plant', -6],
      ['reach', -14, -10, 1.3],
      ['perk', 0],
    ],
    cheering: [
      ['tip', 0, 30, 1.12],
      ['tip', 0, 30, 1.12],
      ['fling', 0, 0, 1.05],
      ['raise', 0],
      ['tip', 0],
      ['tip', 0],
    ],
    thinking: [
      ['plant', 0],
      ['tap', -44, -50, 1.02],
      ['perk', 0],
      ['plant', 0],
      ['plant', 0],
      ['perk', 0],
    ],
    shrugging: [
      ['perk', -4, 40],
      ['perk', -4, 40],
      ['perk', 0, 0, 1.06],
      ['perk', 0, 0, 1.06],
      ['raise', 6],
      ['raise', 6],
    ],
    proud: [
      ['plant', 4, 60],
      ['plant', 4, 60],
      ['raise', 0, 0, 1.1],
      ['raise', 0, 0, 1.1],
      ['plant', 0],
      ['plant', 0],
    ],
    bowing: [
      ['plant', 10],
      ['plant', 0],
      ['plant', 0],
      ['plant', 0],
      ['reach', 24, 0, 1.2],
      ['raise', 20, 0, 1.15],
    ],
    listening: [
      ['plant', 0],
      ['plant', 6],
      ['raise', 0, 0, 1.08],
      ['plant', 0],
      ['perk', 0],
      ['plant', 0],
    ],
    seated: [
      ['sole', -2, 14, 1.12],
      ['sole', 2, 18, 1.06],
      ['plant', -6],
      ['perk', -4],
      ['plant', 0],
      ['plant', 0],
    ],
    jumping: [
      ['fling', 0, 30, 0.98],
      ['drop', 0, 40, 1.05],
      ['drop', 0, 0, 1.12],
      ['raise', 0, 0, 1.1],
      ['fling', 0],
      ['drop', 0],
    ],
    celebrating: [
      ['tip', 6, 30, 1.12],
      ['tip', 0, 30, 1.12],
      ['raise', 0, 0, 1.1],
      ['fling', 0, 0, 1.12],
      ['tip', 0],
      ['tip', 0],
    ],
    reading: [
      ['lotus', -4, -96, 1.1],
      ['lotus', 6, -84, 1.1],
      ['plant', -14],
      ['plant', -14],
      ['perk', 0],
      ['perk', 0],
    ],
    laptop: [
      ['table', 4, 10, 1.05],
      ['table', 4, 10, 1.05],
      ['plant', 0],
      ['plant', 0],
      ['perk', 0],
      ['perk', 0],
    ],
    tea: [
      ['plant', 0],
      ['plant', 0],
      ['plant', 0],
      ['raise', 0],
      ['perk', 0],
      ['plant', 0],
    ],
    phone: [
      ['perk', -10, 50],
      ['plant', 0, 50],
      ['raise', 0],
      ['perk', 0],
      ['plant', 0],
      ['perk', 0],
    ],
    running: [
      ['stream', -16, 0, 1.1],
      ['step', -14, 0, 1.12],
      ['push', 40, 20, 1.1],
      ['step', -46, 0, 1.0],
      ['kick', 26, 0, 1.12],
      ['push', 30, 0, 1.22],
    ],
    leaping: [
      ['drop', 134, 10, 1.1],
      ['stream', 126, 0, 1.2],
      ['stream', 66, 0, 1.24],
      ['drop', 74, 0, 1.12],
      ['fling', 24, 0, 1.2],
      ['kick', 26, 0, 1.12],
    ],
    dancing: [
      ['step', 10, 10, 1.05],
      ['tip', -4, 20, 1.14],
      ['fling', 0, 0, 1.15],
      ['raise', 0, 0, 1.14],
      ['tip', 0, 0, 1.1],
      ['high', -20],
    ],
    presenting: [
      ['plant', 0],
      ['reach', 24, 20],
      ['perk', 0],
      ['raise', 0, 0, 1.12],
      ['plant', 0],
      ['perk', 0],
    ],
    'high-five': [
      ['kick', 20, 0, 1.0],
      ['tip', 0, 30, 1.12],
      ['fling', 0, 0, 1.12],
      ['tip', -10, 0, 1.1],
      ['tip', 0],
      ['tip', 0],
    ],
    'arms-folded': [
      ['tap', 2, 24, 1.04],
      ['plant', -8, 40],
      ['plant', 0],
      ['plant', 0],
      ['perk', 0],
      ['perk', 0],
    ],
    facepalm: [
      ['flat', 0, 60],
      ['plant', -10, 30],
      ['flat', 0, 24],
      ['plant', 0],
      ['plant', 0],
      ['flat', 0],
    ],
    grateful: [
      ['plant', -14, -44, 0.86],
      ['plant', -14, -44, 0.86],
      ['plant', -10, 0, 0.9],
      ['plant', -10, 0, 0.9],
      ['perk', 0],
      ['perk', 0],
    ],
    giggling: [
      ['plant', -14, -30, 0.95],
      ['tap', 0, 20],
      ['raise', 0, 0, 1.05],
      ['perk', 0],
      ['perk', 0],
      ['perk', 0],
    ],
    sneaking: [
      ['step', -16, 0, 1.16],
      ['tip', 0, 0, 1.06],
      ['tip', 0, 0, 1.06],
      ['step', -34, 0, 1.0],
      ['kick', 20],
      ['reach', 24, 0, 1.12],
    ],
    superhero: [
      ['plant', 16, 34, 1.06],
      ['plant', 16, 34, 1.06],
      ['reach', 0, 0, 1.12],
      ['reach', 0, 0, 1.12],
      ['perk', 0],
      ['perk', 0],
    ],
    boxing: [
      ['plant', 14],
      ['plant', 8],
      ['reach', 0],
      ['plant', 0],
      ['reach', 10, 0, 1.12],
      ['perk', 0],
    ],
    selfie: [
      ['plant', 0],
      ['plant', 0],
      ['plant', 0],
      ['high', 0, 0, 1.0],
      ['perk', 0],
      ['perk', 0],
    ],
    meditating: [
      ['lotus', -4, -100, 1.12],
      ['lotus', 6, -90, 1.12],
      ['lotus', -10, -40, 1.0],
      ['lotus', -10, -40, 1.0],
      ['drop', 0, 0, 0.9],
      ['drop', 0, 0, 0.9],
    ],
    relaxing: [
      ['sole', 4, 10, 1.3],
      ['sole', -18, -10, 1.22],
      ['flat', 0, 0, 1.05],
      ['plant', 0],
      ['plant', 0],
      ['perk', 0],
    ],
    sleeping: [
      ['flat', -30, -130, 1.2],
      ['flat', 10, -40, 1.15],
      ['flat', -6, -90, 1.1],
      ['plant', 0, 30],
      ['plant', 0],
      ['plant', 0],
    ],
    sad: [
      ['flat', -2, 40, 1.06],
      ['flat', 4, 66, 1.0],
      ['flat', 0, 14, 1.1],
      ['flat', 0, 40, 1.0],
      ['plant', 0],
      ['flat', 0],
    ],
  };
  // How long and how thick a tentacle is, and where the six of them leave the trunk.
  const ROOTS = [-14, 48, -78, 98, -140, 158],
    LONG = 5.8,
    THICK = [0.94, 0.88, 0.76, 0.62, 0.49, 0.385, 0.3, 0.225, 0.15];
  /**
   * The six resting tentacles; with the two working arms that makes eight. Each point carries, after its radius, the way the
   * suckers face there: always the side a tentacle walks on, so the row never changes sides at a bend.
   */
  function skirt(J, sp) {
    const list = EIGHT[J.st.pose] || EIGHT.idle,
      n = THICK.length;
    return ROOTS.map((a0, i) => {
      const [style, wide = 0, turn, l = 1] = list[i],
        d = Math.sign(a0),
        a = a0 + d * wide,
        // A front one swings outwards as it goes, so its curl is seen from the side.
        swing = d * (turn ?? (i < 2 ? 44 : 0)),
        rows = REST[style],
        s = Math.sin(a * RAD),
        c = Math.cos(a * RAD),
        out = [];
      let p = at(J.pelvis, s * 0.7, -sp.rp * 0.34, c * 0.7);
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1),
          az = (a + swing * Math.min(1, t * 1.25)) * RAD,
          e = rows[k] * RAD,
          r = THICK[k],
          h = [Math.sin(az), 0, Math.cos(az)];
        if (k) {
          const e0 = ((rows[k - 1] + rows[k]) / 2) * RAD,
            step = (l * LONG * (1.28 - 0.56 * t)) / (n - 1);
          p = add(p, dir(J.root, h[0] * Math.cos(e0), Math.sin(e0), h[2] * Math.cos(e0)), step);
        }
        p = [p[0], Math.max(p[1], k ? r * 0.98 : 0), p[2]];
        out.push([...p, r, ...dir(J.root, h[0] * Math.sin(e), -Math.cos(e), h[2] * Math.sin(e))]);
      }
      return { a, p: out };
    });
  }
  /** How far a ball at c must move to be clear of the head and body, or null. */
  function clear(J, sp, c, r, near) {
    let push = null,
      most = 0.02;
    if (!near || !['chin', 'mouth', 'brow', 'cheek'].includes(near) || near === 'cheek') {
      for (const [x, y, z, rx, ry, rz] of sp.skull) {
        const p = into(J.head, c),
          q = [(p[0] - x) / (rx + r), (p[1] - y) / (ry + r), (p[2] - z) / (rz + r)],
          l = hyp(q[0], q[1], q[2]);
        if (l >= 1 || l < 1e-3) continue;
        const v = [p[0] - x, p[1] - y, p[2] - z].map((w) => w * (1 / l - 1)),
          m = hyp(v[0], v[1], v[2]);
        if (m > most) {
          most = m;
          push = dir(J.head, v[0], v[1], v[2]);
        }
      }
    }
    // An ear that hangs is gone round at the front, where the hand can be seen.
    if (sp.ears.kind === 'drop' && near !== 'ear') {
      const p = into(J.head, c);
      for (const [x, y, R] of J.P.ears === 'fly'
        ? [
            [1.34, 0.45, 0.6],
            [1.85, 0.05, 0.78],
            [2.29, -0.3, 0.92],
            [2.6, -0.7, 0.88],
            [2.82, -1.0, 0.78],
          ]
        : [
            [0.72, -0.3, 0.6],
            [0.95, -1.0, 0.78],
            [1.12, -1.75, 0.92],
            [1.06, -2.25, 0.88],
            [1.0, -2.75, 0.78],
          ]) {
        const u = Math.abs(p[0]) - sp.ears.x - x,
          v = p[1] - sp.ears.y - y,
          s = (R + r + 0.12) ** 2 - u * u - v * v,
          gap = s > 0 ? sp.ears.z + Math.sqrt(s) - p[2] : 0;
        if (gap > most) {
          most = gap;
          push = dir(J.head, 0, 0, gap);
        }
      }
    }
    // The locks of a cheek stand out from the head, and a hand goes round them.
    if (sp.cheeks && !['chin', 'mouth', 'brow'].includes(near)) {
      const p = into(J.head, c),
        q = sp.cheeks,
        v = [p[0] - Math.sign(p[0]) * (q.x + 0.2 * q.s), p[1] - q.y + 0.15, p[2] - q.z],
        l = hyp(v[0], v[1], v[2]),
        R = 0.7 * q.s + r;
      if (l < R && R - l > most) {
        most = R - l;
        push = dir(J.head, Math.sign(p[0]) * most, 0, 0);
      }
    }
    return trunk(J, sp, c, r, most) || push;
  }
  /** How far a ball at c must move to leave the trunk, or null when it is out already. */
  function trunk(J, sp, c, r, most = 0.02) {
    let push = null;
    const [a, b, e] = J.back;
    for (let i = 0; i <= 4; i++) {
      const t = i / 4,
        s = 1 - t,
        q = [0, 1, 2].map((k) => s * s * a[k] + 2 * s * t * b[k] + t * t * e[k]),
        R = s * s * sp.rp + 2 * s * t * sp.rb + t * t * sp.rc + r,
        v = add(c, q, -1),
        l = hyp(v[0], v[1], v[2]);
      if (l < R && R - l > most) {
        most = R - l;
        push = v.map((w) => (w / (l || 1)) * (R - l));
      }
    }
    return push;
  }
  // Tails: a direction that bends as it goes. Each row is [turn sideways, lift] in degrees along the length.
  const TAIL = {
    brush: {
      rest: [
        [70, -16],
        [80, 2],
        [88, 34],
        [92, 66],
        [92, 58],
        [90, 14],
      ],
      happy: [
        [74, -6],
        [82, 18],
        [88, 52],
        [92, 84],
        [92, 66],
        [88, 6],
      ],
      low: [
        [56, -30],
        [66, -12],
        [76, -2],
        [84, 2],
        [90, 10],
        [94, 30],
      ],
      under: [
        [52, -26],
        [62, -14],
        [72, 2],
        [80, 24],
        [86, 44],
        [88, 30],
      ],
      fly: [
        [60, 14],
        [66, 13],
        [72, 16],
        [78, 23],
        [84, 28],
        [90, 41],
      ],
    },
    thin: {
      rest: [
        [70, -40],
        [78, -30],
        [84, -10],
        [88, 6],
        [92, 24],
        [96, 46],
      ],
      happy: [
        [60, -6],
        [68, 8],
        [76, 22],
        [84, 36],
        [92, 56],
        [100, 80],
      ],
      low: [
        [50, -30],
        [58, -14],
        [66, -2],
        [74, 2],
        [82, 4],
        [90, 8],
      ],
      fly: [
        [48, 14],
        [54, 18],
        [60, 24],
        [66, 32],
        [72, 42],
        [78, 56],
      ],
    },
    prop: {
      rest: [
        [42, -40],
        [50, -26],
        [58, -6],
        [66, 16],
        [74, 40],
        [80, 62],
      ],
      happy: [
        [44, -36],
        [52, -16],
        [60, 8],
        [68, 34],
        [76, 62],
        [82, 88],
      ],
      low: [
        [42, -40],
        [52, -26],
        [64, -10],
        [78, 0],
        [92, 6],
        [104, 14],
      ],
      fly: [
        [44, 6],
        [50, 6],
        [56, 10],
        [62, 18],
        [68, 28],
        [74, 40],
      ],
    },
    cat: {
      rest: [
        [76, -22],
        [84, -4],
        [90, 34],
        [92, 84],
        [90, 88],
        [86, 10],
      ],
      happy: [
        [78, -16],
        [86, 4],
        [90, 46],
        [92, 96],
        [90, 78],
        [86, -34],
      ],
      low: [
        [64, -30],
        [78, -8],
        [90, 14],
        [100, 48],
        [108, 92],
        [112, 140],
      ],
      flat: [
        [64, -58],
        [110, -30],
        [210, -2],
        [340, 2],
        [460, 6],
        [560, 34],
      ],
      fly: [
        [56, 20],
        [64, 30],
        [72, 26],
        [80, 14],
        [88, 20],
        [96, 44],
      ],
      under: [
        [44, -30],
        [52, -20],
        [62, -4],
        [72, 24],
        [80, 62],
        [84, 96],
      ],
    },
    plume: {
      rest: [
        [80, -8],
        [86, 4],
        [90, 24],
        [92, 50],
        [94, 74],
        [96, 96],
      ],
      happy: [
        [80, -4],
        [86, 10],
        [90, 30],
        [92, 54],
        [94, 80],
        [96, 104],
      ],
      low: [
        [60, -20],
        [68, -8],
        [76, 4],
        [82, 18],
        [88, 34],
        [94, 52],
      ],
      fly: [
        [58, 14],
        [66, 24],
        [74, 38],
        [80, 54],
        [88, 72],
        [94, 92],
      ],
      under: [
        [46, -26],
        [56, -16],
        [66, -2],
        [74, 16],
        [82, 36],
        [88, 54],
      ],
    },
  };
  function tail(J, sp, mood, swing) {
    const T = sp.tail,
      rows = TAIL[T.kind][mood] || TAIL[T.kind].rest,
      n = 11,
      step = T.l / (n - 1),
      yaw = J.P.yaw || 0,
      // A picture taken from the side swings the tail round, so its length still shows.
      // A tail that props the body up stays low and heavy behind it, or from the side it would stand like a chimney.
      heavy = (T.kind === 'prop' || T.kind === 'thin') && J.st.swing ? 1 : 0,
      show = heavy ? (T.kind === 'thin' ? -34 : -20) : J.st.swing || 0;
    // The tail leaves the back of the hips and shows on the right of the picture. Once the body has turned
    // well to the side it trails straight behind instead.
    const trail = yaw > 28;
    let p = at(J.pelvis, trail ? 0 : 0.15, J.P.sit ? -sp.rp * 0.42 : -sp.rp * 0.3, -sp.rp * 0.72);
    const out = [],
      base = frame([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 0, 0, 0, 0, 0, 0),
      low = Math.min(...T.r) * 0.9;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1),
        q = t * (rows.length - 1),
        k = Math.min(rows.length - 2, Math.floor(q)),
        u = q - k,
        mixed = (e) => rows[k][e] + (rows[k + 1][e] - rows[k][e]) * u,
        R = t * (T.r.length - 1),
        m = Math.min(T.r.length - 2, Math.floor(R)),
        r = T.r[m] + (T.r[m + 1] - T.r[m]) * (R - m);
      out.push([p[0], Math.max(p[1], J.P.air ? -99 : r * 0.96), p[2], r]);
      const side =
          (trail
            ? -yaw * 0.72 - 14 - (mixed(0) - rows[0][0]) * 0.3
            : Math.min(mixed(0) + show * Math.min(1, t * 3), Math.max(mixed(0), 90)) - yaw * 0.6) *
          RAD,
        up = (mixed(1) * (heavy && mixed(1) > 0 ? 0.5 : 1) - swing * Math.min(1, t * 2.4)) * RAD;
      // `side` runs from straight back (0) to straight out to the right (90).
      const v = dir(
        base,
        Math.sin(side) * Math.cos(up),
        Math.sin(up),
        -Math.cos(side) * Math.cos(up)
      );
      p = add(p, v, step);
      p[1] = Math.max(p[1], J.P.air ? -99 : low);
    }
    return out;
  }
  return {
    ANKLE,
    ARM,
    POSE,
    REST,
    EIGHT,
    OWN,
    TWO,
    ONE,
    grab,
    solve,
    reach,
    spin,
    add,
    mid,
    dot,
    STAND,
    TAIL,
  };
})();

// ── the shapes ───────────────────────────────────────────────────────────────
// Joints in, solid shapes out: E is an ellipsoid in a frame, T a tube along a smooth curve of
// [x, y, z, radius]. `m` names the colour. Both the drawing and the sculpture read this one list.
const Figure = (() => {
  const { frame, at, dir } = Sculpt,
    { add, mid } = Rig,
    { ANKLE } = Rig;
  const E = (f, r, m = 'fur', o = {}) => ({ t: 'E', f, r, m, ...o }),
    T = (p, m = 'fur', o = {}) => ({ t: 'T', p, m, ...o });
  const on = (f, pts) => pts.map(([x, y, z, r]) => [...at(f, x, y, z), r]);

  /** Where fingers go round the edge of a thing held in both hands: its frame, half width, front face, back face and the height of the hand. */
  function rim(J, prop, d) {
    const f = J.both;
    if (prop === 'book')
      return { f: frame(f, 0, 0.1, 0.12, 0, d * 17, 0), e: 1.98, z: 0.08, b: -0.33, y: -0.2 };
    if (prop === 'laptop')
      return { f: frame(f, 0, -0.34, 0.5, 0, 0, 13), e: 2.0, z: 0.09, b: -0.12, y: 0.62 };
    if (prop === 'sign') return { f, e: 2.62, z: 0.17, b: -0.12, y: -0.1 };
    if (prop === 'gift') return { f, e: 1.34, z: 1.1, y: -0.25 };
    return { f, e: 1.4, z: 0.46, y: 0.02 };
  }
  // How thick a thing is where a hand closes round it.
  const GRIP = {
    lollipop: 0.09,
    balloon: 0.04,
    tea: 0.13,
    magnifier: 0.18,
    'gum-leaves': 0.09,
    trophy: 0.18,
    megaphone: 0.17,
  };
  /** How far the wide part of a thing has to rise to stand clear of the hand that has it, and how far its foot has to drop. */
  const lift = (prop, s) =>
      Math.max(
        0,
        {
          lollipop: 0.8 * s - 0.76,
          magnifier: 0.8 * s - 0.28,
          'gum-leaves': 0.8 * s - 0.26,
          trophy: 0.8 * s - 0.36,
          megaphone: 0.8 * s - 0.4,
        }[prop] || 0
      ),
    drop = (s) => Math.max(0, 0.7 * s - 0.5);
  /**
   * A hand in its own frame: y runs out along the fingers, z is the way the palm faces. The palm comes first, then
   * three fingers and a thumb, each a digit of its own. `ridge` is what shows of a curled finger from the back of the hand.
   */
  function hand(sp, a, prop, J) {
    if (sp.tako) return curl(sp, a, prop, J);
    const s = sp.hand,
      f = a.hand,
      t = -a.d,
      m = sp.paw ? 'paw' : 'fur',
      kind = a.kind === 'grip' ? (!prop ? 'fist' : prop === 'phone' ? 'phone' : 'grip') : a.kind;
    const q = (pts) =>
        on(
          f,
          pts.map(([x, y, z, r]) => [x * s, y * s, z * s, r * s])
        ),
      digit = (p, o = {}) => T(p, m, { k: 0.05, digit: 1, ...o }),
      palm = (x, y, z, r) =>
        E(
          frame(f, x * s, y * s, z * s),
          r.map((v) => v * s),
          m,
          { k: 0.16 }
        ),
      three = [1, 0, -1];
    // The three outer flight feathers fan out for an open wing, fold for a resting one.
    if (sp.bill && (kind === 'open' || kind === 'paw')) {
      const fan = kind === 'open' ? 0.64 : 0.39;
      return [
        palm(0, 0.34, 0, [0.55, 0.57, 0.32]),
        ...three.map((j) => digit(q([
          [j * 0.23, 0.28, 0, 0.31], [j * fan * 0.83, 0.9, 0, 0.26],
          [j * fan, 1.64 - Math.abs(j) * 0.32, -0.12, 0.13],
        ]))),
      ];
    }
    if (kind === 'open') {
      return [
        palm(0, 0.44, 0, [0.52, 0.5, 0.28]),
        ...[
          [-0.33, 1.14, -0.17],
          [0.01, 1.3, 0.01],
          [0.34, 1.12, 0.19],
        ].map(([x, y, e]) =>
          digit(
            q([
              [x * 0.75, 0.5, 0, 0.23],
              [x + e * 0.4, 0.86, 0.02, 0.22],
              [x + e, y, 0.06, 0.2],
            ])
          )
        ),
        digit(
          q([
            [t * 0.26, 0.2, 0.03, 0.22],
            [t * 0.62, 0.42, 0.07, 0.21],
            [t * 0.86, 0.7, 0.12, 0.185],
          ])
        ),
      ];
    }
    if (kind === 'paw') {
      return [
        palm(0, 0.42, 0, [0.5, 0.5, 0.33]),
        ...three.map((i) =>
          digit(
            q([
              [i * 0.24, 0.42, 0, 0.21],
              [i * 0.33, 0.76, 0.02, 0.22],
              [i * 0.33, 1.08 - Math.abs(i) * 0.1, 0.12, 0.2],
            ])
          )
        ),
        // In folded arms the thumb stays close, or it would look like a thumbs up.
        digit(
          q(
            a.name === 'fold'
              ? [
                  [t * 0.26, 0.12, 0.04, 0.19],
                  [t * 0.46, 0.36, 0.1, 0.19],
                  [t * 0.36, 0.7, 0.2, 0.165],
                ]
              : [
                  [t * 0.26, 0.12, 0.04, 0.19],
                  [t * 0.6, 0.34, 0.12, 0.19],
                  [t * 0.56, 0.7, 0.2, 0.165],
                ]
          )
        ),
      ];
    }
    if (kind === 'clasp' && J.both) {
      // The palm is beside the thing and the fingers close over its front edge.
      const g = rim(J, prop, a.d),
        c = Sculpt.into(g.f, at(f, 0, 0.42 * s, 0)),
        d = a.d,
        w = (pts) => pts.map(([x, y, z, r]) => [...at(g.f, x, y, z), r * s]),
        deep = g.b == null,
        round = deep ? 0.3 : 0.14;
      return [
        palm(0, 0.42, 0, [0.5, 0.5, 0.33]),
        ...three.map((i) => {
          const y = c[1] + i * 0.36 * s;
          return digit(
            w([
              [c[0], c[1] + i * 0.26 * s, c[2], 0.22],
              [d * (g.e + round * s), y, g.z - 0.12 * s, 0.22],
              [d * (g.e + 0.16 * s), y, g.z + 0.26 * s, 0.21],
              [d * (g.e - 0.2 * s), y, g.z + 0.16 * s, 0.2],
              [d * (g.e - 0.5 * s), y - 0.02, g.z + 0.12 * s, 0.185],
            ])
          );
        }),
        digit(
          w(
            deep
              ? [
                  [c[0], c[1] + 0.2 * s, c[2] - 0.1 * s, 0.21],
                  [d * (g.e + 0.26 * s), c[1] + 0.62 * s, c[2] + 0.05 * s, 0.21],
                  [d * (g.e + 0.2 * s), c[1] + 0.98 * s, c[2] + 0.22 * s, 0.185],
                ]
              : [
                  [c[0], c[1] + 0.2 * s, c[2], 0.21],
                  [d * (g.e + 0.2 * s), c[1] + 0.5 * s, g.b - 0.2 * s, 0.2],
                  [d * (g.e - 0.45 * s), c[1] + 0.55 * s, g.b - 0.16 * s, 0.18],
                ]
          ),
          { hid: !deep }
        ),
      ];
    }
    if (kind === 'phone') {
      // The back of the hand faces us. The phone lies in the palm, the fingers go round one long edge and the thumb lies along the other.
      const h = J.held,
        d = a.d,
        w = (pts) => pts.map(([x, y, z, r]) => [...at(h, x, y, z), r * s]);
      return [
        palm(0, 0.4, 0, [0.52, 0.5, 0.3]),
        ...three.map((i) => {
          const y = i * 0.36 * s;
          return digit(
            w([
              [d * 0.12, y - 0.16 * s, 0.36 * s, 0.22],
              [-d * 0.42, y - 0.04 * s, 0.42 * s, 0.22],
              [-d * 1.02, y + 0.08 * s, 0.34 * s, 0.2],
              [-d * 1.0, y + 0.1 * s, -0.14, 0.18],
              [-d * 0.62, y + 0.1 * s, -0.3, 0.16],
            ]),
            { back: 1 }
          );
        }),
        digit(
          w([
            [d * 0.3, -0.34 * s, 0.36 * s, 0.22],
            [d * (0.74 + 0.14 * s), -0.12 * s, 0.26 * s, 0.21],
            [d * (0.78 + 0.1 * s), 0.46 * s, 0.1, 0.19],
          ]),
          { back: 1 }
        ),
      ];
    }
    if (kind === 'grip') {
      // Palm behind, three fingers round the outside, the thumb over the top of them.
      const h = J.held,
        d = a.d,
        R = GRIP[prop] || 0.1,
        w = (pts) => pts.map(([x, y, z, r]) => [...at(h, x * s, y * s, z), r * s]);
      return [
        palm(0, 0.42, -0.06, [0.48, 0.52, 0.32]),
        ...three.map((i) => {
          const y = i * 0.35 - 0.1;
          return digit(
            w([
              [d * 0.16, y, -0.3 * s, 0.21],
              [d * 0.6, y, -0.3 * s, 0.21],
              [d * 0.66, y, 0.3 * s, 0.21],
              [d * 0.1, y, R + 0.26 * s, 0.2],
              [-d * 0.24, y - 0.01, R + 0.1 * s, 0.18],
            ]),
            {
              ridge: w([
                [d * -0.12, y, -0.52 * s, 0.17],
                [d * 0.24, y, -0.5 * s, 0.2],
                [d * 0.6, y, -0.3 * s, 0.21],
              ]),
            }
          );
        }),
        digit(
          w([
            [-d * 0.3, 0.02, -0.26 * s, 0.22],
            [-d * 0.62, 0.28, 0.02, 0.21],
            [-d * 0.36, 0.56, R + 0.2 * s, 0.2],
            [d * 0.12, 0.6, R + 0.16 * s, 0.175],
          ])
        ),
      ];
    }
    if (kind === 'thumb') {
      const o = -t;
      return [
        palm(-o * 0.04, 0.46, -0.04, [0.52, 0.54, 0.34]),
        ...three.map((i) => {
          const y = i * 0.35 + 0.42;
          return digit(
            q([
              [o * 0.14, y, -0.16, 0.21],
              [o * 0.62, y, -0.18, 0.21],
              [o * 0.66, y, 0.4, 0.21],
              [o * 0.06, y, 0.52, 0.2],
              [-o * 0.16, y, 0.32, 0.18],
            ]),
            {
              ridge: q([
                [-o * 0.12, y, -0.36, 0.17],
                [o * 0.26, y, -0.34, 0.2],
                [o * 0.62, y, -0.12, 0.21],
              ]),
            }
          );
        }),
        digit(
          q([
            [t * 0.22, 0.4, 0.04, 0.26],
            [t * 0.3, 0.98, 0.1, 0.235],
            [t * 0.18, 1.22, 0.08, 0.22],
            [t * 0.06, 1.56, 0.0, 0.205],
          ])
        ),
      ];
    }
    // A fist, and a pointing hand with the finger on the thumb's side.
    const bent = (x) =>
      digit(
        q([
          [x * 0.9, 0.56, -0.12, 0.21],
          [x, 1.0, -0.16, 0.21],
          [x, 1.02, 0.38, 0.21],
          [x, 0.64, 0.46, 0.2],
          [x, 0.44, 0.26, 0.17],
        ]),
        {
          ridge: q([
            [x * 0.7, 0.26, -0.3, 0.17],
            [x * 0.95, 0.6, -0.3, 0.2],
            [x, 0.94, -0.1, 0.22],
          ]),
        }
      );
    return [
      palm(0, 0.42, -0.06, [0.52, 0.46, 0.34]),
      // What the fingers curl round, or a hole would show from the side.
      { ...palm(0, 0.75, 0.12, [0.55, 0.27, 0.27]), hid: 1 },
      ...(kind === 'point'
        ? [
            digit(
              q([
                [t * 0.28, 0.5, -0.04, 0.23],
                [t * 0.34, 0.98, 0, 0.215],
                [t * 0.33, 1.28, 0.02, 0.2],
                [t * 0.3, 1.64, 0.02, 0.185],
              ])
            ),
            bent(0),
            bent(-t * 0.35),
          ]
        : [-0.35, 0, 0.35].map(bent)),
      digit(
        q(
          kind === 'point'
            ? [
                [t * 0.3, 0.16, 0.1, 0.21],
                [t * 0.5, 0.34, 0.4, 0.21],
                [t * 0.2, 0.6, 0.6, 0.2],
                [-t * 0.14, 0.7, 0.6, 0.18],
              ]
            : [
                [t * 0.3, 0.04, 0.04, 0.21],
                [t * 0.54, 0.18, 0.28, 0.21],
                [t * 0.3, 0.36, 0.6, 0.2],
                [-t * 0.14, 0.44, 0.64, 0.18],
              ]
        )
      ),
    ];
  }
  /**
   * Tako's working arms end in a tip that curls to suit, never in fingers. `again` is the share of the tip from where it lies over
   * itself, so the drawing can give that part a line of its own.
   */
  function curl(sp, a, prop, J) {
    const s = sp.hand,
      f = a.hand,
      t = -a.d,
      kind = a.kind === 'grip' && !prop ? 'fist' : a.kind,
      R = sp.arm.r[2],
      // A tip that reaches the ground lies down on the ground.
      tube = (pts, o = {}) => [
        T(
          J.P.air ? pts : pts.map((q) => [q[0], Math.max(q[1], q[3] * 0.98), ...q.slice(2)]),
          'arm',
          { k: 0.1, ...o }
        ),
      ];
    if (kind === 'clasp' && J.both) {
      // From behind, once round the edge, and the tip curls up on the front.
      const g = rim(J, prop, a.d),
        c = Sculpt.into(g.f, at(f, 0, 0.1, 0)),
        d = a.d,
        z = g.z,
        deep = g.b == null ? 0.42 : 0.06;
      return tube(
        [
          [...at(f, 0, -0.1, 0), R],
          ...on(g.f, [
            [c[0] + d * 0.12, c[1] + 0.12, c[2], 0.42],
            [d * (g.e + 0.36), g.y + 0.02, z - 0.3 - deep, 0.38],
            [d * (g.e + 0.28), g.y + 0.04, z + 0.26, 0.34],
            [d * (g.e - 0.34), g.y - 0.02, z + 0.27, 0.29],
            [d * (g.e - 0.86), g.y + 0.12, z + 0.24, 0.24],
            [d * (g.e - 0.98), g.y + 0.58, z + 0.2, 0.19],
            [d * (g.e - 0.62), g.y + 0.74, z + 0.17, 0.15],
            [d * (g.e - 0.46), g.y + 0.46, z + 0.15, 0.11],
          ]),
        ],
        { front: [g.f, z] }
      );
    }
    if (kind === 'grip') {
      const h = J.held,
        d = a.d;
      // A phone leans on the tentacle that crosses its back and goes round the far edge.
      if (prop === 'phone')
        return tube(
          [
            [...at(f, 0, -0.1, 0), R],
            ...on(h, [
              [-d * 0.1, -0.3, 0.5, 0.42],
              [d * 0.28, 0.02, 0.46, 0.38],
              [d * 0.78, 0.24, 0.42, 0.33],
              [d * 1.08, 0.4, 0.06, 0.28],
              [d * 0.8, 0.52, -0.3, 0.22],
              [d * 0.3, 0.6, -0.34, 0.15],
            ]),
          ],
          { front: [h, 0.1] }
        );
      // One turn and a half round a handle, rising as it goes, with the thin end across the front.
      const q = GRIP[prop] || 0.1;
      return tube(
        [
          [...at(f, 0, -0.1, 0), R],
          ...on(
            h,
            [
              [-d * 0.12, -0.34, -0.42, 0.4],
              [150, -0.3, 0.36],
              [90, -0.24, 0.34],
              [30, -0.16, 0.31],
              [-30, -0.06, 0.28],
              [-90, 0.06, 0.25],
              [-150, 0.18, 0.22],
              [-210, 0.28, 0.19],
              [-270, 0.36, 0.16],
              [-318, 0.46, 0.12],
            ].map((v, i) => {
              if (!i) return v;
              // The angle runs from the far side, 0, over the front, 90.
              const w = ((180 - v[0]) * Math.PI) / 180,
                m = q + v[2] * 0.96;
              return [-d * Math.cos(w) * m, v[1], -Math.sin(w) * m, v[2]];
            })
          ),
        ],
        { front: [h, 0.04] }
      );
    }
    const path = {
      // Unrolled like a fern, with the suckers to the viewer.
      open: [
        [0, 0, 0, R],
        [t * 0.05, 0.72, 0, 0.42],
        [t * 0.02, 1.36, 0, 0.36],
        [t * -0.2, 1.92, 0.03, 0.3],
        [t * -0.66, 2.2, 0.06, 0.24],
        [t * -1.1, 1.98, 0.08, 0.19],
        [t * -1.08, 1.56, 0.1, 0.15],
        [t * -0.76, 1.5, 0.1, 0.11],
      ],
      point: [
        [0, 0, 0, R],
        [0, 0.8, 0, 0.36],
        [t * -0.04, 1.6, 0, 0.26],
        [t * -0.02, 2.3, 0, 0.18],
        [t * 0.06, 2.75, 0, 0.12],
      ],
      // A loop for the fist and a fat tip that stands up out of it.
      thumb: [
        [0, -0.1, 0, R],
        [t * -0.5, -0.12, 0, 0.43],
        [t * -0.98, 0.16, 0, 0.42],
        [t * -0.94, 0.66, 0.02, 0.4],
        [t * -0.44, 0.72, 0.2, 0.37],
        [t * -0.16, 0.42, 0.46, 0.35],
        [t * -0.36, 0.72, 0.66, 0.34],
        [t * -0.42, 1.24, 0.6, 0.31],
        [t * -0.36, 1.72, 0.52, 0.23],
      ],
      paw: [
        [0, 0, 0, R],
        [t * 0.0, 0.56, 0.02, 0.4],
        [t * 0.12, 1.06, 0.06, 0.33],
        [t * 0.5, 1.4, 0.1, 0.27],
        [t * 0.94, 1.24, 0.14, 0.21],
        [t * 0.98, 0.84, 0.16, 0.16],
        [t * 0.68, 0.72, 0.18, 0.11],
      ],
      // Laid over the face from one side to the other.
      slap: [
        [0, 0, 0, R],
        [0, 0.8, -0.06, 0.44],
        [t * 0.04, 1.6, 0.02, 0.4],
        [t * 0.02, 2.36, 0.3, 0.34],
        [t * 0.1, 2.96, 0.74, 0.27],
        [t * 0.34, 3.3, 1.12, 0.19],
      ],
    }[kind] || [
      [0, 0, 0, R],
      [t * -0.42, 0.34, 0, 0.45],
      [t * -0.46, 0.94, 0, 0.44],
      [t * 0.06, 1.22, 0.02, 0.42],
      [t * 0.5, 0.9, 0.08, 0.39],
      [t * 0.44, 0.42, 0.22, 0.35],
      [t * 0.02, 0.3, 0.4, 0.3],
      [t * -0.12, 0.62, 0.48, 0.25],
      [t * 0.1, 0.8, 0.5, 0.19],
    ];
    return tube(
      on(
        f,
        path.map(([x, y, z, r]) => [x * s, y * s, z * s, r])
      ),
      { again: { thumb: 0.52, fist: 0.5 }[path.length === 9 && kind !== 'thumb' ? 'fist' : kind] }
    );
  }
  /**
   * The suckers along a tentacle, one row on the side it walks on, each as big as the place it sits on and a gap apart: { p, v, n, r }.
   * `b` are the points of the tentacle with the way that side faces after the radius. They lean a little towards `lean`, so the row is
   * seen from the front too. Both mediums set these, so they are the same suckers.
   */
  function suckers(b, from, to, lean = [0, 0, 0.55], share = 0.34) {
    const { unit, hyp } = Sculpt,
      out = [],
      first = Math.round(from * (b.length - 1)),
      last = to * (b.length - 1);
    let gap = 0;
    for (let i = Math.max(1, first); i <= last; i++) {
      const q = b[i],
        o = b[i - 1],
        v = add(q, o, -1),
        l = hyp(v[0], v[1], v[2]);
      if (l < 1e-6) continue;
      const r = Math.min(0.2, q[3] * share);
      gap -= l;
      if (gap > 0) continue;
      const way = add(q.slice(4, 7), lean),
        k = (way[0] * v[0] + way[1] * v[1] + way[2] * v[2]) / (l * l),
        n = unit(add(way, v, -k));
      gap = r * 2.5;
      out.push({ p: add(q, n, q[3] * 0.93), v: unit(v), n, r, i });
    }
    return out;
  }
  /** The end of a shin, short of the ankle by enough to stay inside the foot. */
  const shin = (sp, g) => {
    const v = Rig.add(g.knee, g.ankle, -1),
      l = Math.hypot(...v) || 1,
      k = Math.min(l * 0.6, Math.max(0, sp.leg.r[2] - sp.foot.h * 0.6));
    return Rig.add(g.ankle, v, k / l);
  };
  /**
   * A foot: x outwards, y up, z towards the toes. Each toe is the end of a ray that starts at the heel, and every ray lies
   * on the ground, so the sole is flat, the toes grow out of the foot and the creases between them fade in from nothing.
   */
  function foot(sp, g) {
    const { heel, back, step, toes } = sp.feet,
      lo = -ANKLE * sp.foot.h,
      f = g.foot,
      m = sp.paw ? 'paw' : 'fur',
      [sw, sh, sl, sz] = step;
    const p = toes.map(([x, z, r, k = 0.62]) =>
      T(
        on(f, [
          [g.d * x * 0.3, lo + heel, -back, heel],
          [g.d * x * 1.05, lo + heel * k + r * (1 - k), z * 0.45, heel * k + r * (1 - k)],
          [g.d * x, lo + r, z, r],
        ]),
        m,
        { k: 0.34, k1: 0.14, many: 1 }
      )
    );
    p.push(E(frame(f, 0, lo + sh + 0.08, sz), [sw, sh, sl], m, { k: 0.3 }));
    return p;
  }
  /** The bare skin under a foot, in the foot's own frame: [x, z, half width, half length]. The first is the big pad. */
  function soles(sp, d) {
    const { ball, toes } = sp.feet;
    if (sp.bill) return [];
    return [
      [d * ball[0], ball[1], ball[2], ball[3]],
      ...toes.map(([x, z, r]) => [d * x, z + r * 0.12, r * 0.56, r * 0.62]),
    ];
  }
  /**
   * The spots of a spotted coat, on the skin of the parts they belong to: { on, i, t, p, n, r }, with `n` the way the skin faces there.
   * The drawing and the 3D figure both paint these, so it is the same animal in either.
   */
  function dapple(J, F) {
    const C = J.sp.spots,
      out = [];
    if (!C) return out;
    const { cross, unit } = Sculpt,
      RAD = Math.PI / 180,
      along = (p, t) => {
        const u = t * (p.length - 1),
          k = Math.min(p.length - 2, u | 0);
        return {
          q: p[k].map((v, j) => v + (p[k + 1][j] - v) * (u - k)),
          v: unit(add(p[k + 1], p[k], -1)),
        };
      },
      put = (on, i, t, q, n, r) =>
        out.push({ on, i, t, p: add(q, n, q[3]), n, r, turn: out.length * 2.4 });
    const limb = (on, i, p, list) => {
      const b = Flat.beads(p, 6).map((e) => e[5]);
      for (const [t, a, r] of list) {
        const { q, v } = along(b, t),
          s = unit(cross(v, [0.2, 0.3, 1])),
          w = cross(s, v);
        put(
          on,
          i,
          t,
          q,
          [0, 1, 2].map((k) => s[k] * Math.cos(a * RAD) + w[k] * Math.sin(a * RAD)),
          r
        );
      }
    };
    const trunk = Flat.beads(F.torso[0].p, 6).map((e) => e[5]);
    for (const [t, a, r] of C.body) {
      const { q, v } = along(trunk, t),
        x = unit(add(J.pelvis.slice(0, 3), J.chest.slice(0, 3))),
        z = unit(cross(x, v));
      put(
        'body',
        0,
        t,
        q,
        [0, 1, 2].map((k) => x[k] * Math.sin(a * RAD) + z[k] * Math.cos(a * RAD)),
        r
      );
    }
    F.arms.forEach((a, i) => limb('arm', i, a.limb.p, C.arms[i]));
    F.legs.forEach((g, i) => limb('leg', i, g.limb.p, C.legs[i]));
    if (F.tail) limb('tail', 0, F.tail.p, C.tail);
    const [x, y, z, a, b, c] = J.sp.skull[0];
    for (const [round, up, r] of C.head) {
      const e = [
        a * Math.sin(round * RAD) * Math.cos(up * RAD),
        b * Math.sin(up * RAD),
        c * Math.cos(round * RAD) * Math.cos(up * RAD),
      ];
      out.push({
        on: 'head',
        i: 0,
        t: 0,
        p: at(J.head, x + e[0], y + e[1], z + e[2]),
        n: unit(dir(J.head, e[0] / (a * a), e[1] / (b * b), e[2] / (c * c))),
        r,
        turn: out.length * 2.4,
      });
    }
    return out;
  }
  /** How far out the edge of a spot is in one direction: never quite round, and no two alike. */
  const blot = (r, a, turn) =>
    r * (1 + 0.12 * Math.sin(2 * a + turn) + 0.06 * Math.sin(3 * a + turn * 2.3));
  /** Where an ear is and how it is turned, for the mood it is in. */
  function earFrame(sp, J, d) {
    const e = sp.ears,
      k = droop(J, d),
      low = Math.max(0, k),
      back = k > 0 ? k * (e.kind === 'long' ? 46 : 26) : k * 8,
      open = e.kind === 'round' ? 14 : 20,
      own = J.P.ears === 'fly' ? 0 : pick(J.st.mood?.fold, d > 0 ? 1 : 0, 0),
      // In the drawing the far ear of a turned head always shows some of its opening.
      fold = J.st.flat
        ? Math.min(
            own,
            Math.max(
              0,
              60 - open - (d * Math.asin(Math.max(-1, Math.min(1, J.head[6]))) * 180) / Math.PI
            )
          )
        : own;
    return frame(
      J.head,
      d * (e.x + (e.kind === 'point' ? 0.25 * low : 0)),
      e.y - 0.3 * low + 0.1 * Math.max(0, -k),
      e.z,
      d * (e.roll - back),
      d * (open + fold),
      -14 * low
    );
  }
  /** How far one ear hangs, from 0 to 1, or pricks up, below 0. The pose and the face both have a say, and in flight the wind decides. */
  const droop = (J, d) => {
    const own = pick(J.st.mood?.ears, d > 0 ? 1 : 0, 0);
    return J.P.ears === 'fly' ? -0.75 : J.P.ears === 'back' ? Math.max(1, own) : own;
  };
  function ear(sp, J, d) {
    const e = sp.ears,
      f = e.kind === 'drop' ? J.head : earFrame(sp, J, d);
    if (e.kind === 'round') {
      const p = [E(f, e.r, 'fur')];
      // A koala's ears end in long loose fur.
      if (e.fluff)
        for (const [a, l] of [
          [-70, 0.42],
          [-40, 0.6],
          [-10, 0.62],
          [20, 0.5],
        ]) {
          const r = (a * Math.PI) / 180,
            c = Math.cos(r),
            s = Math.sin(r);
          p.push(
            lock(
              f,
              d * c * e.r[0] * 0.82,
              s * e.r[1] * 0.82,
              0.05,
              d * c * l,
              s * l - 0.2,
              0.05,
              0.52,
              'fur'
            )
          );
        }
      return { f, p };
    }
    if (e.kind === 'oval') return { f, p: [E(frame(f, 0, 0.1, 0), e.r, 'fur')] };
    if (e.kind === 'long')
      return {
        f,
        p: [
          T(
            on(f, [
              [0, -0.7, 0, 0.5],
              [d * 0.06, 0.3, 0, 0.84],
              [d * 0.1, 1.15, 0, 0.66],
              [d * 0.02, 2.05, 0.05, 0.15],
            ]),
            'ear',
            { flat: 0.55 }
          ),
        ],
      };
    if (e.kind === 'point')
      return {
        f,
        p: [
          T(
            on(f, [
              [0, -0.4, 0, 1.12],
              [d * 0.05, 0.62, 0, 0.74],
              [d * 0.12, 1.72, 0.02, 0.13],
            ]),
            'fur',
            { k: 0.2 }
          ),
        ],
      };
    // A dropped ear hangs from the side of the head whichever way the head tips, and lags a little.
    const fly = J.P.ears === 'fly' ? 1 : -0.42 * droop(J, d) * (droop(J, d) > 0 ? 0.4 : 1),
      root = at(J.head, d * (e.x + fly * 0.12), e.y + fly * 0.4, e.z),
      out = dir(J.head, d, 0, 0),
      // Mostly with the head, so an ear never falls across an eye.
      own = dir(J.head, 0, -1, 0),
      down = Sculpt.unit([own[0] * 0.7, own[1] * 0.7 - 0.3, own[2] * 0.7]),
      p1 = add(add(root, out, 0.72 + fly * 0.5), down, 0.3 - fly * 0.35),
      p2 = add(add(root, out, 1.12 + fly * 1.05), down, 1.75 - fly * 1.05),
      p3 = add(add(root, out, 1.0 + fly * 1.7), down, 2.75 - fly * 1.35);
    return {
      f,
      p: [
        T(
          [
            [...root, 0.5],
            [...p1, 0.62],
            [...p2, 0.92],
            [...p3, 0.78],
          ],
          'ear',
          { k: 0.12, curl: 1 }
        ),
      ],
      drop: [root, p1, p2, p3],
    };
  }
  /** Little tapering locks of fur: at the crown, the cheeks and wherever a silhouette wants one. */
  const lock = (f, x, y, z, dx, dy, dz, r, m = 'fur') =>
    T(
      on(f, [
        [x, y, z, r],
        [x + dx * 0.55, y + dy * 0.6, z + dz * 0.5, r * 0.72],
        [x + dx, y + dy, z + dz, r * 0.12],
      ]),
      m,
      { k: 0.08, lock: 1 }
    );

  /**
   * The body as cloth feels it: the trunk and the upper arms, without hands or head. Everything is told in the frame of the chest, round
   * a point in the middle of the neck: `a` is the way round in degrees (0 is the front, 90 the side) and `up` the way up.
   * Both mediums lay their cloth on these points, so a scarf goes over the shoulders in either.
   */
  function drape(J, F) {
    const { sp } = J,
      C = J.chest,
      { WORLD, into, probe } = Sculpt,
      RAD = Math.PI / 180,
      wool = sp.curl ? 0.2 : 0, // cloth lies on the curls, not on the skin below
      O = [0, 0.3, 0],
      m = Sculpt.model(),
      trunk = Flat.beads(F.torso[0].p, 4)
        .map((b) => b[5])
        .filter((b) => into(C, b)[1] + b[3] > -2.1),
      // Only as far as cloth reaches: a forearm crossed in front of the chest does not lift a scarf.
      stubs = F.arms.map((a) => {
        const [s, e] = a.limb.p,
          q = (t) => s.map((v, i) => v + (e[i] - v) * t);
        return [s, q(0.35), q(0.7)];
      });
    /** The same body, `more` thicker, laid into a model. */
    const copy = (on, mat, more, k = 0.45) => {
      trunk.forEach(([x, y, z, r], i) => {
        if (i % 2 === 0 || i === trunk.length - 1)
          on.ellipsoid(frame(WORLD, x, y, z), mat, [r + more, r + more, r + more], {
            k: i ? k : 0,
          });
      });
      for (const p of stubs)
        on.tube(
          WORLD,
          mat,
          p.map(([x, y, z, r]) => [x, y, z, r + more]),
          { k }
        );
    };
    m.solid(0.5);
    copy(m, 0, wool);
    const way = (a, up) => [
      Math.sin(a * RAD) * Math.cos(up * RAD),
      Math.sin(up * RAD),
      Math.cos(a * RAD) * Math.cos(up * RAD),
    ];
    const feel = (list) =>
      probe(m, (away) => {
        const reach = (a, up) => {
          const d = way(a, up);
          let s = 4.4;
          for (let n = 0; n < 40; n++) {
            const e = away(...at(C, O[0] + d[0] * s, O[1] + d[1] * s, O[2] + d[2] * s));
            if (e < 0.006 || s < 0.2) break;
            s -= e * 0.96;
          }
          return s;
        };
        return list(reach);
      });
    const spot = (a, up, s) => {
      const d = way(a, up);
      return [O[0] + d[0] * s, O[1] + d[1] * s, O[2] + d[2] * s];
    };
    /**
     * A loop round the neck as [x, y, z, way round, outwards]. `front`, `side` and `back` say how high it runs there. Next to a raised arm
     * it climbs until it lies between the arm and the neck.
     */
    const loop = ({ front, side, back, lift = 0, n = 36 }) =>
      feel((reach) => {
        let q = Array.from({ length: n }, (_, i) => {
          const a = (i / n) * 360,
            c = Math.cos(a * RAD),
            most = sp.rn + 0.8 + 3 * Math.max(0, c) ** 2 + 1.2 * Math.max(0, -c) ** 2;
          let up = side + ((c > 0 ? front : back) - side) * c * c,
            s = reach(a, up);
          for (; s > most && up < 78; up += 6) s = reach(a, up + 6);
          return [up, Math.min(s, most)];
        });
        for (let t = 0; t < 3; t++)
          q = q.map((v, i) => {
            const l = q[(i + n - 1) % n],
              r = q[(i + 1) % n];
            return [(l[0] + 2 * v[0] + r[0]) / 4, (l[1] + 2 * v[1] + r[1]) / 4];
          });
        return q.map(([up, s], i) => {
          const a = (i / n) * 360;
          return [...spot(a, up, s + lift), a, way(a, up)];
        });
      });
    /** Where a plane through three points of the chest's frame cuts the skin, from one way round to another. */
    const plane = (p, q, r) => {
      const n = Sculpt.unit(Sculpt.cross(add(q, p, -1), add(r, p, -1))),
        s = n[1] < 0 ? -1 : 1;
      return { n: n.map((v) => v * s), o: p };
    };
    const edge = (pl, from, to, n = 14, lift = 0) =>
      feel((reach) =>
        Array.from({ length: n }, (_, i) => {
          const a = from + ((to - from) * i) / (n - 1);
          let lo = -75,
            hi = 80;
          for (let k = 0; k < 9; k++) {
            const u = (lo + hi) / 2,
              p = add(spot(a, u, reach(a, u)), pl.o, -1);
            if (p[0] * pl.n[0] + p[1] * pl.n[1] + p[2] * pl.n[2] < 0) lo = u;
            else hi = u;
          }
          const u = (lo + hi) / 2;
          return spot(a, u, reach(a, u) + lift);
        })
      );
    /** The skin at x, y of the chest's front, `lift` in front of it. */
    const front = (x, y, lift = 0) =>
      probe(m, (away) => {
        let z = 4.5;
        for (let n = 0; n < 40; n++) {
          const e = away(...at(C, x, y, z));
          if (e < 0.006 || z < -1) break;
          z -= e * 0.96;
        }
        return [x, y, z + lift];
      });
    // How high the throat is: where the chest comes closest under the chin. A head that is held high shows more neck.
    const chin = (p) =>
      Math.min(
        ...sp.skull.map(([x, y, z, a, b, c]) => {
          const q = into(J.head, p),
            k = Sculpt.hyp((q[0] - x) / a, (q[1] - y) / b, (q[2] - z) / c);
          return (k - 1) * Math.min(a, b, c);
        })
      );
    let throat = -0.25;
    while (throat < 0.9 && chin(at(C, ...front(0, throat + 0.12))) > 0.34) throat += 0.08;
    /** The way up to a height on the front of the neck. */
    const rise = (y) => Math.atan2(y - O[1], front(0, y)[2]) / RAD;
    return {
      C,
      O,
      throat,
      rise,
      spot,
      copy,
      loop,
      plane,
      edge,
      front,
      feel,
      wool,
      stubs,
      into: (p) => into(C, p),
    };
  }

  /**
   * A cape as strips that run from the shoulders to the hem, side by side, four points each. It follows the back, hangs to the ground from
   * there and is pushed clear of the legs. A tail comes out through a slit. In the wind it streams out to one side, or straight behind an animal that runs across the page.
   */
  function cloak(J, F, D) {
    const { sp } = J,
      { WORLD, probe, unit } = Sculpt,
      C = J.chest,
      H = J.pelvis,
      flat = (v) => {
        const l = Math.hypot(v[0], v[2]);
        return l > 0.3 ? [v[0] / l, 0, v[2] / l] : v;
      },
      floor = J.P.air || 0,
      n1 = unit(mid(dir(C, 0, 0, -1), dir(H, 0, 0, -1))),
      n2 = flat(dir(H, 0, 0, -1)),
      side = unit(mid(dir(C, 1, 0, 0), dir(H, 1, 0, 0))),
      wind = !(J.P.air || J.P.ears === 'fly') ? 0 : Math.abs(dir(C, 0, 0, 1)[0]) > 0.4 ? 2 : 1,
      n = wind === 1 ? 37 : 25, // cloth that is spread wider takes more strips
      wide = Math.max(sp.rn * 2.8, sp.rp + 1.35),
      low = C[10] - floor - 0.5,
      m = Sculpt.model(),
      ball = ([x, y, z, r]) =>
        m.ellipsoid(frame(WORLD, x, y, z), 0, [r + D.wool, r + D.wool, r + D.wool]);
    m.solid(0.4);
    Flat.beads(F.torso[0].p, 3).forEach((b) => ball(b[5]));
    for (const g of F.legs) for (const p of [...g.limb.p, [...g.ankle, sp.foot.w]]) ball(p);
    for (const q of F.skirt || []) if (Math.abs(q.a) > 80) m.tube(WORLD, 0, q.p.p);
    const top = D.feel((reach) =>
      Array.from({ length: n }, (_, i) => {
        const u = (i / (n - 1)) * 2 - 1,
          a = 180 - u * 82,
          up = 8 + 14 * u * u;
        return at(C, ...D.spot(a, up, Math.min(sp.rc + 0.5, reach(a, up)) + 0.05));
      })
    );
    const rows = probe(m, (away) =>
      top.map((a, i) => {
        const u = (i / (n - 1)) * 2 - 1,
          v = wind === 1 ? (1 + u) / 2 : 0,
          fold = Math.sin(u * 8.2 + 0.6) * 0.5 + Math.sin(u * 14 + 2) * 0.22,
          put = (o, k, z, x, y = 0) =>
            [0, 1, 2].map((j) => o[j] + k[j] * z + side[j] * x + (j === 1 ? y : 0));
        let q;
        if (wind === 2) {
          const far = (t) =>
            put(
              C.slice(9),
              n2,
              sp.rc + low * 0.92 * t,
              u * (sp.rc + (wide * 0.8 - sp.rc) * t),
              -low * (0.5 * t - 0.12 * t * t) - 0.35 * t * u + 0.3 * Math.sin(t * 5 + u)
            );
          q = [a, far(0.3), far(0.66), far(1)];
        } else {
          const w1 = Math.max(sp.rn * 1.65, sp.rb * 0.9),
            hem = put(
              J.back[0],
              n2,
              sp.rp + 0.6 - 0.8 * u * u + v * 0.5,
              u * wide + (wind ? 0.5 + 3.1 * v : 0)
            );
          hem[1] = floor + 0.46 + low * (0.2 * v + 0.1 * v * v) + 0.06 * fold;
          const hip = put(
            J.back[0],
            n2,
            sp.rp + 0.32 - 0.55 * u * u,
            u * (w1 * 0.4 + wide * 0.6) + (wind ? 0.2 + 1.5 * v : 0),
            0.2 + 0.7 * v
          );
          hip[1] = Math.max(hip[1], hem[1] + 0.2);
          q = [
            a,
            put(J.back[1], n1, sp.rb + 0.18 - 0.3 * u * u, u * w1 + v * 0.45, 0.35),
            hip,
            hem,
          ];
        }
        for (let k = 1; k < 4; k++) {
          const p = q[k],
            t = k / 3,
            o = k === 1 && wind < 2 ? n1 : wind === 2 ? [0, 1, 0] : n2;
          for (let j = 0; j < 3; j++) p[j] += o[j] * fold * (0.12 + 0.34 * t) * (1 + 0.5 * v);
          for (let j = 0; j < 14; j++) {
            const d = away(...p);
            if (d > 0.2) break;
            for (let h = 0; h < 3; h++) p[h] += o[h] * (0.22 - d) * 0.8;
          }
          p[1] = Math.max(0.16, p[1]);
        }
        return q;
      })
    );
    // Where a leg pushes only a few strips aside the ones beside them give way too, or the sheet would tear.
    for (let t = 0; t < 3; t++) {
      const old = rows.map((q) => q.map((p) => p.slice()));
      for (let i = 1; i < n - 1; i++)
        for (let k = 1; k < 4; k++)
          for (let j = 0; j < 3; j++)
            rows[i][k][j] = (old[i - 1][k][j] + 2 * old[i][k][j] + old[i + 1][k][j]) / 4;
    }
    return rows;
  }

  function build(J, prop) {
    const { sp } = J,
      out = { arms: [], legs: [], ears: [] };
    const [p0, p1, p2] = J.back,
      collar = at(J.chest, 0, sp.neck * 0.9, 0.05);
    out.torso = [
      T(
        [
          // The ibis has a long taper behind a rounded breast.
          ...(sp.bill ? on(J.pelvis, [
            [0, 0.32, -3.83, 0.21], [0, 0.49, -2.78, 1.04], [0, 0.36, -1.62, 1.75],
          ]) : []),
          [...p0, sp.rp],
          [...p1, sp.rb],
          [...p2, sp.rc],
          ...(sp.bill ? [] : [[...collar, sp.rn]]),
        ],
        'body',
        { k: 0, curl: sp.curl }
      ),
    ];
    if (sp.bill) {
      // A slim black neck joins the moving head to the white breast.
      out.throat = T([
        [...p2, 0.92],
        [...at(J.chest, 0, 1.16, 0.57), 0.75],
        [...at(J.chest, 0, 2.01, 0.3), sp.rn],
        [...J.nape, sp.rn],
        [...J.head.slice(9), 0.86],
      ], 'throat', { k: 0 });
      // Fan the trailing feathers slightly. Lift them clear of the ground when sitting.
      const lift = J.P.sit ? 0.8 : 0;
      out.plume = [-1, 0, 1].map((d) => T(on(J.pelvis, [
        [d * 0.42, 0.52, -2.32, 0.69],
        [d * 0.61, lift * 0.4 + 0.51, -3.31, 0.49],
        [d * 0.77, lift + 0.05, -4.12, 0.32],
        [d * 0.84, lift - 0.44 + Math.abs(d) * 0.28, -4.52 + Math.abs(d) * 0.24, 0.13],
      ]), 'plume', { k: 0.1, k1: 0.05 }));
    }
    if (sp.curl)
      for (const [x, y, z, s] of [
        [-0.55, -0.35, 1.45, 0.62],
        [0.1, -0.7, 1.62, 0.72],
        [0.62, -0.3, 1.42, 0.6],
      ])
        out.torso.push(
          E(frame(J.chest, x, y, z), [s, s * 0.9, s * 0.7], 'bib', { k: 0.12, only3: 1 })
        );
    out.arms = J.arms.map((a) => ({
      ...a,
      limb: T(
        [
          [...a.shoulder, sp.arm.r[0]],
          [...a.elbow, sp.arm.r[1]],
          [...a.wrist, sp.arm.r[2]],
        ],
        'arm',
        { k: 0.42, k1: 0.12, root: 1, curl: sp.curl }
      ),
      hand: hand(sp, a, prop, J),
    }));
    // Which way the suckers of a working arm look: down and forwards along the arm, with the palm at the tip.
    if (sp.tako)
      for (const [i, a] of out.arms.entries()) {
        const w = dir(J.chest, 0, -0.75, 0.8),
          f = J.arms[i].hand,
          z = f.slice(6, 9);
        a.limb.p = a.limb.p.map((q, k) => [...q, ...(k < 2 ? w : mid(w, z))]);
        a.hand[0].p = a.hand[0].p.map((q) => [...q, ...z]);
        const b = [...Flat.beads(a.limb.p, 8).slice(6), ...Flat.beads(a.hand[0].p, 6)].map(
          (e) => e[5]
        );
        // A tip that is rolled up or closed round something hides its own.
        a.cups = suckers(b, 0.12, a.hand[0].front || a.hand[0].again ? 0.36 : 0.98, [0, 0, 0.2]);
      }
    if (J.skirt)
      out.skirt = J.skirt.map((q) => ({
        a: q.a,
        p: T(q.p, 'skirt', { k: 0.5, k1: 0.03, root: 1, many: 1 }),
      }));
    out.legs = (J.skirt ? [] : J.legs).map((g) => ({
      ...g,
      limb: T(
        [
          [...g.hip, sp.leg.r[0] * (J.P.sit ? 0.8 : 1)],
          [...g.knee, sp.leg.r[1] * (J.P.sit ? 0.9 : 1)],
          [...shin(sp, g), sp.leg.r[2]],
        ],
        'leg',
        { k: 0.5, k1: 0.12, root: 1, curl: sp.curl }
      ),
      pad: foot(sp, g),
    }));
    if (J.tail)
      out.tail = T(J.tail, 'tail', {
        k: 0.5,
        k1: 0.03,
        root: 1,
        curl: sp.tail.kind === 'plume' ? sp.curl : 0,
      });
    out.skull = sp.skull.map(([x, y, z, a, b, c]) =>
      E(frame(J.head, x, y, z), [a, b, c], 'face', { k: 0.5, curl: sp.curl })
    );
    out.locks = [];
    if (sp.tuft && !J.st.hat && J.st.wear !== 'headphones') {
      // A cowlick: a few soft locks of different lengths that overlap and all lean one way, at different depths, so it is there from every side.
      const { x, y, z, s } = sp.tuft;
      for (const [u, l, w] of [
        [-0.42, 0.62, 0.1],
        [0.34, 0.66, -0.3],
        [-0.06, 1, -0.06],
      ]) {
        const q = [x + u * s, y - 0.14 - Math.abs(u) * 0.2, z + w],
          k = l * s;
        out.locks.push(
          T(
            on(J.head, [
              [...q, 0.34 * s],
              [q[0] + 0.02 * k, q[1] + 0.62 * k, q[2] + 0.05, 0.27 * s],
              [q[0] + 0.72 * k, q[1] + 0.86 * k, q[2] + 0.12, 0.03],
            ]),
            'fur',
            { k: 0.08, lock: 1 }
          )
        );
      }
    }
    if (sp.cheeks) {
      const c = sp.cheeks;
      for (const d of [-1, 1])
        for (const [i, [dy, l]] of [
          [0.42, 0.72],
          [0, 0.92],
          [-0.42, 0.7],
        ].entries()) {
          const e = lock(
              J.head,
              d * (c.x - 0.42 - i * 0.1),
              c.y + dy * c.s,
              c.z,
              d * l * c.s,
              (-0.2 - i * 0.16) * c.s,
              -0.85 * c.s,
              0.34 * c.s
            ),
            X = Sculpt.dir(J.head, 1, 0, 0);
          out.locks.push({
            ...e,
            cheek: 1,
            p: e.p.map((q, k) => [
              ...add(q, X, d * (0.1 + 0.16 * k)),
              q[3] * (k === 2 ? 1.6 : 1.3),
            ]),
          });
        }
    }
    if (sp.curl) {
      // The topknot: soft rounds of wool rather than one smooth dome.
      for (const [x, y, z, s] of [
        [-1.55, 1.75, 0.35, 0.86],
        [-0.85, 2.5, 0.35, 0.92],
        [0.05, 2.78, 0.45, 0.98],
        [0.95, 2.48, 0.35, 0.9],
        [1.6, 1.72, 0.3, 0.84],
        [-0.5, 1.95, 1.35, 0.8],
        [0.55, 1.92, 1.38, 0.82],
        [0, 2.3, -0.8, 1.0],
        [-1.0, 1.7, -1.2, 1.0],
        [1.0, 1.7, -1.2, 1.0],
      ])
        out.locks.push(E(frame(J.head, x, y, z), [s, s * 0.9, s * 0.92], 'fur', { k: 0.14 }));
    }
    // The upper and lower bill share the same taper in both media. The lower
    // half opens about the hinge when the pose calls for an open mouth.
    if (sp.bill) {
      const mouth = Draw.mouthOf(sp, J.st.mouth);
      const gape = J.st.hush || !mouth.open ? 0 : /laugh|roar|yawn/.test(J.st.mouth) ? 0.19 : 0.1;
      // The shaft runs forward almost level before the last third sweeps down.
      const arc = (lower) => {
        const angle = lower ? gape : 0, c = Math.cos(angle), s = Math.sin(angle);
        const points = Array.from({ length: 15 }, (_, i) => {
          const t = i / 14, r = 0.105 + 0.34 * (1 - t) ** 1.45;
          const reach = (lower ? 5.15 : 5.24) * t * (1.22 - 0.22 * t);
          const hinge = lower ? 1.03 * 0.445 : 0;
          const drop = 0.08 * t + 2.16 * t ** 2.85 + (lower ? 1.03 * r - hinge : 0);
          return [0, -0.3 - hinge - drop * c - reach * s, 1.53 + reach * c - drop * s, lower ? 0.79 * r : r];
        });
        return T(on(J.head, points), 'bill', { k: 0, k1: 0 });
      };
      out.bill = [arc(true), arc(false)];
    }
    out.ears = sp.ears.kind === 'none' ? [] : [-1, 1].map((d) => ({ d, ...ear(sp, J, d) }));
    return out;
  }
  return {
    build,
    suckers,
    drape,
    cloak,
    E,
    T,
    on,
    lock,
    earFrame,
    shin,
    soles,
    dapple,
    blot,
    rim,
    lift,
    drop,
  };
})();

// ── the flat drawing ─────────────────────────────────────────────────────────
// Every part is projected to the page and traced as a dark edge, a body colour and the lit side of it.
// Light comes from the upper left, so an edge is thin on top and heavier underneath.
const Flat = (() => {
  const { frame, at, dir, into, unit, cross, hyp, clamp01 } = Sculpt,
    n1 = Trace.n1;
  const S = 56,
    GROUND = 738,
    PITCH = (7 * Math.PI) / 180,
    CP = Math.cos(PITCH),
    SP = Math.sin(PITCH);
  const see = (p) => [400 + S * p[0], GROUND - S * (p[1] * CP - p[2] * SP), p[2] * CP + p[1] * SP];
  const facing = (v) => v[2] * CP + v[1] * SP;
  const P = (fill, d, more = '') =>
    d ? '<path fill="' + fill + '"' + more + ' d="' + d + '"/>' : '';
  const L = (stroke, w, d) =>
    '<path fill="none" stroke="' +
    stroke +
    '" stroke-width="' +
    n1(w) +
    '" stroke-linecap="round" stroke-linejoin="round" d="' +
    d +
    '"/>';

  // ── projected shapes ───────────────────────────────────────────────────────
  /** A tube as circles along its curve: [x, y, r, how far along]. */
  function beads(p, per = 5) {
    const Q = p.length === 2 ? [p[0], p[0].map((v, i) => (v + p[1][i]) / 2), p[1]] : p,
      n = Q.length,
      out = [],
      m = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    for (let i = 1; i < n - 1; i++) {
      const a = i === 1 ? Q[0] : m(Q[i - 1], Q[i]),
        b = Q[i],
        c = i === n - 2 ? Q[n - 1] : m(Q[i], Q[i + 1]);
      for (let j = i === 1 ? 0 : 1; j <= per; j++) {
        const t = j / per,
          s = 1 - t,
          q = a.map((v, k) => s * s * v + 2 * s * t * b[k] + t * t * c[k]),
          [x, y, z] = see(q);
        out.push([x, y, q[3] * S, (i - 1 + t) / (n - 2), z, q]);
      }
    }
    return out;
  }
  /** Curly fur: soft rounds along both sides of a tube, and round its free end. Large and small ones take turns, as locks do. */
  function fleece(b, root) {
    const out = [],
      SIZE = [15, 21, 13, 17, 23, 14, 19];
    let run = 0,
      n = 0;
    for (let i = 1; i < b.length; i++) {
      const p = b[i - 1],
        q = b[i],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        l = Math.hypot(dx, dy);
      run += l;
      if (run < 11 + SIZE[n % 7] || (root && q[3] < 0.3)) continue;
      run = 0;
      n++;
      for (const d of [-1, 1]) {
        const r = Math.min(SIZE[(n + (d > 0 ? 3 : 0)) % 7], q[2] * 0.8),
          o = q[2] - r + 3 + r * 0.14;
        out.push([q[0] + (d * dy * o) / (l || 1), q[1] - (d * dx * o) / (l || 1), r]);
      }
    }
    return out;
  }
  function cone(px, py, ax, ay, ex, ey, ra, rb) {
    const bx = ex - ax,
      by = ey - ay,
      l2 = bx * bx + by * by,
      rr = ra - rb,
      a2 = l2 - rr * rr,
      x = px - ax,
      y = py - ay;
    if (a2 <= 1e-6) return ra > rb ? Math.hypot(x, y) - ra : Math.hypot(px - ex, py - ey) - rb;
    const il = 1 / l2,
      h = x * bx + y * by,
      z = h - l2,
      u = x * l2 - bx * h,
      v = y * l2 - by * h,
      x2 = u * u + v * v,
      k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(z) * a2 * z * z * l2 > k) return Math.sqrt(x2 + z * z * l2) * il - rb;
    if (Math.sign(h) * a2 * h * h * l2 < k) return Math.sqrt(x2 + h * h * l2) * il - ra;
    return (Math.sqrt(x2 * a2 * il) + h * rr) * il - ra;
  }
  /** One shape as a measure of distance on the page. `w` fattens it; a root is not fattened. */
  function dist2(s) {
    if (s.t === 'E') {
      const f = s.f,
        o = see([f[9], f[10], f[11]]);
      let A = 0,
        B = 0,
        C = 0;
      for (let i = 0; i < 3; i++) {
        const r = s.r[i] * S,
          x = f[i * 3] * r,
          y = -(f[i * 3 + 1] * CP - f[i * 3 + 2] * SP) * r;
        A += x * x;
        B += x * y;
        C += y * y;
      }
      const m = (A + C) / 2,
        e = Math.sqrt(((A - C) / 2) ** 2 + B * B),
        r0 = Math.sqrt(m + e),
        r1 = Math.sqrt(Math.max(1, m - e)),
        t = 0.5 * Math.atan2(2 * B, A - C),
        c = Math.cos(t),
        n = Math.sin(t);
      return {
        box: [o[0] - r0, o[1] - r0, o[0] + r0, o[1] + r0],
        z: o[2],
        k: s.k,
        at(px, py, w) {
          const X = px - o[0],
            Y = py - o[1],
            x = (X * c + Y * n) / (r0 + w),
            y = (Y * c - X * n) / (r1 + w),
            k0 = Math.hypot(x, y),
            k1 = Math.hypot(x / (r0 + w), y / (r1 + w));
          return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -r1 - w;
        },
      };
    }
    const b = s.beads || beads(s.p, s.lock ? 6 : s.digit || s.many ? 5 : s.p.length < 4 ? 14 : 8),
      E = new Float64Array(b.length + 2),
      puffs = s.curl ? fleece(b, s.root) : [],
      R = Math.max(...b.map((q) => q[2])) + (s.curl ? 6 : 0);
    const grow = b.map((q) => (s.root ? clamp01((q[3] - 0.12) / 0.38) : 1)),
      X = Float64Array.from(b, (q) => q[0]),
      Y = Float64Array.from(b, (q) => q[1]),
      wide = Float64Array.from(b, (q) => q[2]);
    // The widths are the same for every point of one outline, so they are worked out once for it.
    let w0 = 0,
      more0 = 0;
    return {
      box: [
        Math.min(...b.map((q) => q[0])) - R,
        Math.min(...b.map((q) => q[1])) - R,
        Math.max(...b.map((q) => q[0])) + R,
        Math.max(...b.map((q) => q[1])) + R,
      ],
      z: b[b.length >> 1][4],
      k: s.k,
      beads: b,
      at(px, py, w, lit) {
        // The rounds nearest to the point first, then the true sides next to those.
        const more = lit && s.root ? (lit === 'skin' ? 1.2 : 14) : 0,
          n = b.length;
        if (w !== w0 || more !== more0) {
          for (let i = 0; i < n; i++) wide[i] = b[i][2] + w * grow[i] + (1 - grow[i]) * more;
          w0 = w;
          more0 = more;
        }
        let d = 1e9,
          best = 1e9;
        E[0] = E[n + 1] = 1e9;
        for (let i = 0; i < n; i++) {
          const x = px - X[i],
            y = py - Y[i],
            e = Math.sqrt(x * x + y * y) - wide[i];
          E[i + 1] = e;
          if (e < best) best = e;
        }
        for (let i = 0; i < n; i++) {
          const e = E[i + 1];
          if (e > best + 2 || e > E[i] || e > E[i + 2]) continue;
          if (i)
            d = Math.min(d, cone(px, py, X[i - 1], Y[i - 1], X[i], Y[i], wide[i - 1], wide[i]));
          if (i < n - 1)
            d = Math.min(d, cone(px, py, X[i], Y[i], X[i + 1], Y[i + 1], wide[i], wide[i + 1]));
        }
        for (const q of puffs) {
          const e = Math.hypot(px - q[0], py - q[1]) - q[2] - w;
          if (e < d) d = e;
        }
        return d;
      },
    };
  }
  /** Several shapes as one. */
  function group(list, k = 10) {
    const A = list.map((s) => (s.at ? s : dist2(s)));
    return {
      box: [
        Math.min(...A.map((a) => a.box[0])),
        Math.min(...A.map((a) => a.box[1])),
        Math.max(...A.map((a) => a.box[2])),
        Math.max(...A.map((a) => a.box[3])),
      ],
      at(x, y, w = 0, lit = false) {
        let d = 1e9;
        for (const a of A) {
          const b = a.box;
          // Too far to matter here.
          const far = Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3]) - w;
          if (far > d + k) continue;
          const e = a.at(x, y, w, lit),
            q = (a.k == null ? k : a.k * 30) || 0,
            h = q > 0 ? Math.max(0, q - Math.abs(d - e)) / q : 0;
          d = Math.min(d, e) - h * h * q * 0.25;
        }
        return d;
      },
    };
  }
  const boxOf = (b, pad) => ({ x0: b[0] - pad, y0: b[1] - pad, x1: b[2] + pad, y1: b[3] + pad });
  const EDGE = 6.2,
    DROP = 3.6;
  /** The full outline of a limb, to go behind the body it grows from, so that the two outlines run together. */
  function rimOf(shapes, c) {
    const q = group(
      shapes.map((s) => ({ ...s, root: 0 })),
      9
    );
    return P(
      c.dark,
      Trace.shape((x, y) => q.at(x, y - DROP, EDGE), boxOf(q.box, 16))
    );
  }
  /** Two measures as one, the corner between them rounded over `k`. */
  const soft = (a, b, k) => {
    const h = Math.max(0, k - Math.abs(a - b)) / k;
    return Math.min(a, b) - h * h * k * 0.25;
  };
  /**
   * How near to us the skin of a limb is at a point of the page, in units, and how far along the limb the point lies. Where a limb
   * folds over itself the part nearer the hand counts. Just outside the limb the answer is that of its edge.
   */
  const front = (list) => {
    const n = list.length,
      gap = new Float64Array(n + 2).fill(1e9);
    return (x, y) => {
      let z = -99,
        at = 1;
      for (let i = 0; i < n; i++) {
        const b = list[i],
          d = Math.hypot(x - b[0], y - b[1]),
          e = (gap[i + 1] = d - b[2]);
        if (e < 0) z = Math.max(z, b[4] + Math.sqrt(b[2] * b[2] - d * d) / S);
        else if (e < 10) z = Math.max(z, b[4]);
      }
      for (let i = 2; i <= n; i++)
        if (gap[i] < gap[at] || (gap[i] < 8 && gap[i] <= gap[i - 1] && gap[i] <= gap[i + 1]))
          at = i;
      const [p, q, r] = [gap[at - 1], gap[at], gap[at + 1]],
        k = p > 1e8 || r > 1e8 || p + r - 2 * q < 1e-6 ? 0 : (p - r) / (2 * (p + r - 2 * q)),
        t = list[at - 1][3];
      return [
        z,
        t + k * (k > 0 ? list[Math.min(n - 1, at)][3] - t : t - list[Math.max(0, at - 2)][3]),
      ];
    };
  };
  /**
   * The corner where a limb's outline runs into the edge of the body fills with a little ink, as it does under a brush. It narrows with
   * the corner, so nothing ends in a block or a thorn.
   */
  const closeUp = (q, body, c, laid) =>
    P(
      c.dark,
      Trace.shape(
        (x, y) => {
          const a = q.at(x, y - DROP, EDGE),
            b = a > 14 ? 9 : body.at(x, y);
          return b < -14 || b > 3 || laid.some((g) => g.at(x, y, 0) < 3)
            ? 9
            : Math.max(b - 1.5, soft(a, -b, 11));
        },
        boxOf(q.box, 14)
      )
    );
  /** Light on a shape with locks of fur: a lock is lit or it is not, so no shadow cuts across one. */
  function furLight(g, core, locks, [sx, sy]) {
    const mid = [(core.box[0] + core.box[2]) / 2, (core.box[1] + core.box[3]) / 2],
      sun = locks.filter((s) => {
        const t = s.beads[s.beads.length - 1],
          x = t[0] - mid[0],
          y = t[1] - mid[1];
        return x * 0.55 + y * 0.83 < -0.2 * Math.hypot(x, y);
      }),
      lit = sun.length ? group(sun, 6) : null;
    return (x, y) =>
      Math.max(g.at(x, y) + 0.4, Math.min(core.at(x + sx, y + sy), lit ? lit.at(x, y) + 0.4 : 99));
  }
  /** Edge, shade and lit side of a group of shapes. */
  function solid(g, c, o = {}) {
    const box = boxOf(g.box, 16),
      w = o.edge ?? EDGE,
      [sx, sy] = o.light || [7, 11],
      // What `hide` holds below nothing is behind something else. No line is drawn along that edge.
      // The three tones stop a little apart there, or a hair of the darker one would show round the lighter.
      cut = (f, more, ink) =>
        o.hide
          ? (x, y) => {
              const d = f(x, y);
              return d > 9 ? d : -soft(-d, o.hide(x, y, ink) + more, 14);
            }
          : f,
      body = Trace.shape(
        cut((x, y) => g.at(x, y), 0),
        box
      ),
      edge = w ? Trace.shape(cut(o.ink || ((x, y) => g.at(x, y - DROP, w)), -1.4, true), box) : '',
      lit = Trace.shape(
        cut(
          o.lit ||
            ((x, y) => {
              const d = g.at(x, y, -0.4, 'skin');
              return d > 6 ? d : Math.max(d, (o.lamp || g).at(x + sx, y + sy, 0, true));
            }),
          0.8
        ),
        box
      );
    return { body, edge, lit, art: P(c.dark, edge) + P(c.shade, body) + P(c.fur, lit), g };
  }
  /** Part of a group that also lies inside something else. */
  const inside = (g, other, inset = 0) =>
    Trace.shape((x, y) => Math.max(g.at(x, y) + inset, other(x, y)), boxOf(g.box, 6));

  // ── the surface of a head ──────────────────────────────────────────────────
  /** Marks and features are placed on the front of the head by x and y; this finds how far forward that is. */
  function faceOf(sp, J) {
    const bones = sp.facial || sp.skull;
    const z = (x, y) => {
      let m = -0.6;
      for (const [cx, cy, cz, a, b, c] of bones) {
        const u = 1 - ((x - cx) / a) ** 2 - ((y - cy) / b) ** 2;
        if (u <= 0) continue;
        const e = cz + c * Math.sqrt(u),
          h = Math.max(0, 0.55 - Math.abs(m - e)) / 0.55;
        m = Math.max(m, e) + h * h * 0.55 * 0.25;
      }
      // A snout that swings out takes the bridge of the nose along, less and less towards the brow.
      return sp.far
        ? m + sp.far * Sculpt.step01(1.5, sp.muzzle, y) * Sculpt.step01(1.9, 0.7, Math.abs(x))
        : m;
    };
    const held = (x, y) =>
      bones.some(([cx, cy, , a, b]) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 < 0.97);
    const home = (x, y) => {
      // A mark that runs off the face stops at its edge.
      for (let i = 0; i < 24 && !held(x, y); i++) {
        x *= 0.975;
        y = -0.4 + (y + 0.4) * 0.975;
      }
      return [x, y];
    };
    const put = (x, y) => {
      [x, y] = home(x, y);
      return see(at(J.head, x, y, z(x, y)));
    };
    /**
     * A corner of a marking. Where the skin has turned away from us the marking goes on round the head, so its corner
     * lies past the outline `g` and the drawing cuts it there. Otherwise a patch would end short of the chin of a bent head.
     */
    const wrap = (x, y, g) => {
      [x, y] = home(x, y);
      let top = -9,
        n = [0, 0, 1];
      for (const [cx, cy, cz, a, b, c] of bones) {
        const u = 1 - ((x - cx) / a) ** 2 - ((y - cy) / b) ** 2,
          e = cz + c * Math.sqrt(Math.max(0, u));
        if (u > -0.02 && e > top)
          [top, n] = [e, [(x - cx) / (a * a), (y - cy) / (b * b), (e - cz) / (c * c)]];
      }
      const v = dir(J.head, ...unit(n)),
        dx = v[0],
        dy = -(v[1] * CP - v[2] * SP),
        l = hyp(dx, dy, 0) || 1;
      let [px, py] = see(at(J.head, x, y, z(x, y)));
      // Below the nose a long snout hides the far cheek, so there the marking ends at the outline of the snout.
      if (
        sp.far > 0.1 &&
        x * J.head[6] > 0 &&
        Math.abs(x) > 0.5 &&
        y < sp.muzzle + (sp.far > 0.6 ? 0.4 : -0.4)
      ) {
        const w = dir(J.head, x, y < sp.muzzle ? (y - sp.muzzle) * 1.2 : 0, 0),
          k = Math.hypot(w[0], w[1]) || 1;
        for (let i = 0; i < 40 && g.at(px, py) < 5; i++)
          [px, py] = [px + (w[0] / k) * 4, py - (w[1] / k) * 4];
        return [px, py];
      }
      // A patch that reaches the chin goes on under it, also when the head is thrown back.
      if (sp.chin && y < sp.chin - (sp.drop || 0) + 0.3 && Math.abs(x) < 1) {
        for (let i = 0; i < 24 && g.at(px, py) < 5; i++)
          [px, py] = [px + (dx / l) * 4, py + (dy / l) * 4];
        return [px, py];
      }
      if (facing(v) > 0.16) return [px, py];
      // Only a corner near the outline goes over. One on the far side of a snout stays where it is.
      for (let i = 0; i < 12; i++) {
        const [qx, qy] = [px + (dx / l) * 4 * i, py + (dy / l) * 4 * i];
        if (g.at(qx, qy) > 5) return [qx, qy];
      }
      return [px, py];
    };
    const normal = (x, y) => {
      const e = 0.12;
      return unit([
        -(z(x + e, y) - z(x - e, y)) / (2 * e),
        -(z(x, y + e) - z(x, y - e)) / (2 * e),
        1,
      ]);
    };
    /** A frame lying on the face, facing out; `soft` flattens it towards the front. */
    const lay = (x, y, soft = 0.6, lift = 0) => {
      const n = normal(x, y),
        k = unit([n[0] * soft, n[1] * soft, 1]),
        r = unit(cross([0, 1, 0], k)),
        u = cross(k, r),
        o = at(J.head, x, y, z(x, y) + lift);
      return [...dir(J.head, ...r), ...dir(J.head, ...u), ...dir(J.head, ...k), ...o];
    };
    /** Half the width of the head at height y. */
    const side = (y) =>
      Math.max(
        ...bones.map(([cx, cy, , a, b]) => {
          const u = 1 - ((y - cy) / b) ** 2;
          return u > 0 ? cx + a * Math.sqrt(u) : 0;
        })
      );
    return { z, put, wrap, lay, normal, side };
  }
  /** The page matrix of a frame, so art drawn in pixels lies on it. */
  function matrix(f, k = 1) {
    const o = see([f[9], f[10], f[11]]),
      a = [f[0] * k, -(f[1] * CP - f[2] * SP) * k],
      b = [-f[3] * k, (f[4] * CP - f[5] * SP) * k];
    return (
      'matrix(' +
      [a[0], a[1], b[0], b[1]].map((v) => v.toFixed(3)).join(' ') +
      ' ' +
      n1(o[0]) +
      ' ' +
      n1(o[1]) +
      ')'
    );
  }
  const lay = (f, art, k) => '<g transform="' + matrix(f, k) + '">' + art + '</g>';
  return {
    S,
    GROUND,
    see,
    facing,
    P,
    L,
    beads,
    dist2,
    group,
    soft,
    front,
    solid,
    rimOf,
    closeUp,
    furLight,
    inside,
    boxOf,
    faceOf,
    matrix,
    lay,
    EDGE,
    DROP,
  };
})();

// ── faces ────────────────────────────────────────────────────────────────────
// Lids are what make an expression, so each mood sets them first. `up` and `low` are how far each lid comes
// over the eye, in eye heights, with a tilt that lifts the inner end when it is negative; `brow` is [lift, tilt].
// The rest of the head joins in: `ears` droop from 0 to 1 or prick up below 0, `fold` turns their openings outwards in degrees,
// `slit` is how wide the pupil of a cat is, and `head` is [turn, nod, tilt], for a face that is not the pose's own.
// A pair means picture left and picture right.
const MOOD = {
  friendly: { mouth: 'smile' },
  happy: { mouth: 'grin', low: 0.16, brow: [0.14, 0], ears: -0.4, head: [0, -2, -4] },
  joyful: { mouth: 'laugh', eye: 'arc', brow: [0.26, 0], ears: -0.9, head: [0, -7, 3] },
  laughing: {
    mouth: 'roar',
    eye: 'squeeze',
    brow: [0.2, -4],
    tears: 1,
    ears: 0.55,
    fold: 14,
    head: [-3, -8, -9],
  },
  wink: {
    mouth: 'smirk',
    eye: ['arc', 'open'],
    low: 0.1,
    brow: [
      [-0.02, 0],
      [0.24, -4],
    ],
    ears: [0.4, -0.4],
    head: [0, 0, -8],
  },
  loving: {
    mouth: 'dreamy',
    eye: 'heart',
    brow: [0.16, -8],
    blush: 1,
    ears: 0.4,
    fold: 8,
    head: [0, 0, -9],
  },
  starstruck: {
    mouth: 'wow',
    eye: 'star',
    brow: [0.36, -4],
    ears: -1,
    wide: 1.06,
    head: [0, -4, 0],
  },
  surprised: {
    mouth: 'o',
    iris: 0.72,
    slit: 1.9,
    wide: 1.13,
    brow: [0.42, 0],
    ears: -1.2,
    head: [0, -3, 0],
  },
  curious: {
    mouth: 'quirk',
    brow: [
      [0.02, 4],
      [0.46, -10],
    ],
    wide: 1.03,
    iris: 1.06,
    slit: 1.7,
    ears: [-0.9, 0.35],
    fold: [0, 34],
    head: [5, -1, -14],
  },
  focused: {
    mouth: 'tip',
    up: 0.2,
    low: 0.06,
    tilt: 1,
    brow: [0.1, 3],
    slit: 1.25,
    ears: 0.15,
    fold: 10,
    head: [0, 7, 3],
  },
  sceptical: {
    mouth: 'skew',
    up: [0.42, 0.06],
    tilt: [4, 0],
    brow: [
      [-0.18, 8],
      [0.42, -8],
    ],
    slit: 0.8,
    ears: [0.6, -0.5],
    fold: [24, 0],
    head: [-6, 0, 6],
  },
  worried: {
    mouth: 'wobble',
    iris: 0.8,
    slit: 1.7,
    brow: [0.18, -26],
    up: 0.05,
    tilt: -8,
    ears: 0.85,
    fold: 10,
    head: [0, 4, 4],
  },
  sad: {
    mouth: 'frown',
    up: 0.26,
    tilt: -17,
    brow: [0.04, -28],
    slit: 1.5,
    look: 'down',
    ears: 1.15,
    head: [0, 9, -6],
  },
  sleepy: {
    mouth: 'slack',
    up: 0.55,
    tilt: -3,
    brow: [0.12, -6],
    ears: [0.55, 0.9],
    fold: 12,
    head: [0, 7, -9],
  },
  asleep: {
    mouth: 'tiny',
    eye: 'shut',
    brow: [-0.06, -6],
    ears: 0.9,
    fold: 10,
    head: [0, 12, -13],
  },
  cheeky: {
    mouth: 'tongue',
    eye: ['open', 'arc'],
    low: 0.12,
    brow: [
      [0.28, -4],
      [0.02, 6],
    ],
    ears: [-0.5, 0.3],
    head: [3, 0, 9],
  },
  determined: {
    mouth: 'firm',
    up: 0.17,
    low: 0.1,
    tilt: 17,
    brow: [-0.12, 22],
    slit: 0.75,
    ears: 0.3,
    fold: -10,
    head: [0, 5, 0],
  },
  grumpy: {
    mouth: 'scowl',
    up: 0.36,
    tilt: 17,
    brow: [-0.22, 24],
    look: 'ahead',
    slit: 0.5,
    ears: 1.05,
    fold: 40,
    head: [0, 8, 0],
  },
  embarrassed: {
    mouth: 'sheepish',
    up: 0.1,
    tilt: -7,
    low: 0.12,
    brow: [0.14, -20],
    blush: 1,
    look: 'aside',
    slit: 1.4,
    ears: 0.8,
    fold: 8,
    head: [-7, 6, -6],
  },
  amazed: {
    mouth: 'gasp',
    wide: 1.12,
    iris: 1,
    slit: 2,
    brow: [0.5, -4],
    look: 'up',
    ears: -1.2,
    head: [0, -7, 0],
  },
  proud: { mouth: 'beam', eye: 'arc', brow: [0.14, 8], ears: -0.7, head: [6, -11, 4] },
  content: {
    mouth: 'smile',
    eye: 'shut',
    brow: [0.14, -4],
    blush: 0.5,
    ears: 0.3,
    fold: 6,
    head: [0, -3, -6],
  },
  attentive: {
    mouth: 'calm',
    wide: 1.06,
    brow: [0.34, -2],
    slit: 1.35,
    ears: -1.2,
    fold: -8,
    head: [0, -2, 0],
  },
  unimpressed: {
    mouth: 'flat',
    up: 0.45,
    tilt: 0,
    brow: [-0.04, 0],
    slit: 0.7,
    ears: 0.45,
    fold: 30,
    head: [-4, -3, 0],
  },
  yawning: {
    mouth: 'yawn',
    eye: 'shut',
    brow: [0.3, -12],
    tears: 0.5,
    ears: 1,
    fold: 16,
    head: [0, -9, -5],
  },
};
const LOOK = {
  ahead: [0, 0],
  viewer: [0, 0],
  left: [-1, 0.05],
  right: [1, 0.05],
  up: [0.25, -0.95],
  down: [0, 0.95],
  aside: [-0.95, 0.35],
};
/** One eye's settings out of a mood, where a pair means picture left and picture right. */
const pick = (v, i, or) => (v == null ? or : Array.isArray(v) ? (v[i] ?? or) : v);
const browOf = (b, i) => (b == null ? [0, 0] : Array.isArray(b[0]) ? b[i] : b);

// ── things to hold, wear and set round the figure, drawn flat ────────────────
// Everything is drawn in pixels about its own middle or grip and laid on the same frame the 3D thing uses.
const Things = (() => {
  const { frame, at, dir } = Sculpt,
    { P, L, S, see, lay } = Flat,
    n1 = Trace.n1;
  const ell = (x, y, rx, ry, c, more = '') =>
    '<ellipse cx="' +
    n1(x) +
    '" cy="' +
    n1(y) +
    '" rx="' +
    n1(rx) +
    '" ry="' +
    n1(ry) +
    '" fill="' +
    c +
    '"' +
    more +
    '/>';
  const box = (x, y, w, h, r, c) =>
    '<rect x="' +
    n1(x) +
    '" y="' +
    n1(y) +
    '" width="' +
    n1(w) +
    '" height="' +
    n1(h) +
    '" rx="' +
    n1(r) +
    '" fill="' +
    c +
    '"/>';
  const g = (t, art) => '<g transform="' + t + '">' + art + '</g>';
  const HEART = 'M0 22C-48-7-14-37 0-16C14-37 48-7 0 22Z',
    SPARK = 'M0-30Q4-4 26 0Q4 3 0 30Q-4 4-26 0Q-4-4 0-30Z';
  const heart = (x, y, k, c, r = 0) =>
    g(
      'translate(' + n1(x) + ' ' + n1(y) + ') rotate(' + r + ') scale(' + n1(k * 10) / 10 + ')',
      P(c, HEART)
    );
  const spark = (x, y, k, c, r = 0) =>
    g(
      'translate(' + n1(x) + ' ' + n1(y) + ') rotate(' + r + ') scale(' + n1(k * 10) / 10 + ')',
      P(c, SPARK)
    );
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
    hex = (v) =>
      '#' +
      v
        .map((x) =>
          Math.max(0, Math.min(255, Math.round(x)))
            .toString(16)
            .padStart(2, '0')
        )
        .join('');
  const mixed = (a, b, t) => {
    const p = rgb(a),
      q = rgb(b);
    return hex(p.map((v, i) => v + (q[i] - v) * t));
  };
  const bright = (h) => {
    const [r, gg, b] = rgb(h);
    return (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
  };
  /** The design system's colour in the four tones a drawing needs. */
  const tones = (brand, on, inside) =>
    inside
      ? {
          brand: mixed(brand, '#ffffff', 0.8),
          on: brand,
          deep: mixed(brand, '#ffffff', bright(brand) < 0.28 ? 0.34 : 0.3),
          lit: '#ffffff',
          pale: '#ffffff',
        }
      : {
          brand,
          on,
          deep: mixed(brand, '#0b1018', bright(brand) < 0.25 ? 0.5 : 0.42),
          lit: mixed(brand, '#ffffff', bright(brand) < 0.25 ? 0.2 : 0.28),
          pale: mixed(brand, '#ffffff', 0.82),
        };

  // Held in one hand. The grip is at 0, 0. `h` is how far the wide part rises to stand clear of the hand, `b` how far a foot drops.
  const rise = (h, art) => g('translate(0 ' + n1(-h) + ')', art);
  const HELD = {
    lollipop: (c, d, h) =>
      L('#a8916f', 17, 'M0 76V' + n1(-58 - h)) +
      L('#f7ecd8', 10, 'M0 76V' + n1(-58 - h)) +
      rise(
        h,
        ell(0, -104, 60, 60, c.deep) +
          ell(0, -106, 54, 54, c.brand) +
          L(
            c.on,
            9,
            'M0-106c0-14 20-14 22 2c2 22-24 32-42 20c-24-16-18-54 10-64c30-10 58 8 60 38'
          ) +
          L(c.lit, 7, 'M-42-118Q-38-140-18-148')
      ),
    tea: (c, d) =>
      g(
        'scale(' + -d + ' 1)',
        L(c.deep, 25, 'M-32-38C10-48 12 38-38 27') +
          L(c.brand, 13, 'M-32-38C10-48 12 38-38 27') +
          P(c.deep, 'M-134-62H-24Q-22 26-44 48Q-79 62-114 48Q-136 26-134-62Z') +
          P(c.brand, 'M-129-60H-29Q-28 20-48 40Q-79 52-110 40Q-130 20-129-60Z') +
          P(c.lit, 'M-120-46Q-120 14-104 32Q-112 36-116 26Q-128-6-127-46Z') +
          ell(-79, -60, 55, 14, c.deep) +
          ell(-79, -60, 49, 10.5, '#7a4632') +
          ell(-88, -61, 24, 4, '#a4674b')
      ) +
      heart(76 * d, 0, 0.72, c.on) +
      '<g opacity=".55">' +
      L('#9aa3b2', 7, 'M' + 98 * d + '-88q-14-18 0-34t0-32') +
      L('#9aa3b2', 7, 'M' + 66 * d + '-88q-14-18 0-34t0-32') +
      '</g>',
    phone: (c, d) =>
      g(
        'translate(0 -10)',
        box(-44, -122, 88, 158, 19, c.deep) +
          box(-39, -118, 78, 149, 15, c.brand) +
          box(d < 0 ? 0 : -32, -110, 32, 34, 10, c.deep) +
          ell(d < 0 ? 16 : -16, -100, 7.5, 7.5, '#dfe6ee') +
          ell(d < 0 ? 16 : -16, -100, 4, 4, INK) +
          ell(d < 0 ? 16 : -16, -84, 5, 5, '#dfe6ee') +
          spark(0, -44, 0.7, c.on)
      ),
    balloon: (c) =>
      L('#8a91a0', 4, 'M-3 84Q4 70 0 50C-10 20 12-30 2-80S20-150 14-172') +
      P(c.deep, 'M0-176L28-176L14-194Z') +
      P(
        c.deep,
        'M14-352C70-352 92-308 88-266C84-222 44-186 14-184C-16-186-56-222-60-266C-64-308-42-352 14-352Z'
      ) +
      P(
        c.brand,
        'M14-347C64-347 86-306 82-267C78-226 42-192 14-190C-14-192-50-226-54-267C-58-306-36-347 14-347Z'
      ) +
      L(c.lit, 12, 'M-32-272Q-34-312-4-328') +
      ell(-28, -248, 6, 7, c.lit),
    magnifier: (c, d, h) =>
      L(c.deep, 30, 'M0 66V' + n1(-16 - h)) +
      L(c.brand, 20, 'M0 64V' + n1(-16 - h)) +
      rise(
        h,
        ell(0, -84, 66, 66, c.deep) +
          ell(0, -84, 60, 60, c.brand) +
          ell(0, -84, 45, 45, '#e4f5fb') +
          P('#c3e4ef', 'M-34-55A45 45 0 0 0 40-105A45 45 0 0 1-34-55Z') +
          L(WHITE, 8, 'M-28-92Q-24-114-4-118')
      ),
    'gum-leaves': (c, d, h) => {
      const leaf = (x, y, r, k) =>
        g(
          'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + k + ')',
          P('#3f6b57', 'M0 4C-26-22-22-78 8-112C28-72 24-24 0 4Z') +
            P('#6fa083', 'M1-2C-20-26-16-74 8-104C22-70 19-26 1-2Z') +
            L('#9cc4a8', 3.5, 'M2-8Q-2-54 7-92')
        );
      return (
        L(
          '#7a5a43',
          9,
          'M0 66Q-4 20 0 ' +
            n1(-h) +
            'L4 ' +
            n1(-70 - h) +
            'Q8 ' +
            n1(-100 - h) +
            ' 2 ' +
            n1(-128 - h)
        ) +
        rise(
          h,
          leaf(0, -40, -58, 0.86) +
            leaf(2, -62, 52, 0.9) +
            leaf(4, -92, -34, 0.88) +
            leaf(4, -106, 26, 0.94) +
            [
              [-22, -44],
              [24, -34],
            ]
              .map(
                ([x, y]) =>
                  Array.from({ length: 11 }, (_, i) =>
                    L(
                      '#e2574f',
                      4,
                      'M' +
                        x +
                        ' ' +
                        y +
                        'l' +
                        n1(Math.cos((i / 11) * 6.283) * 21) +
                        ' ' +
                        n1(Math.sin((i / 11) * 6.283) * 21)
                    )
                  ).join('') + ell(x, y, 9, 9, '#ffd98a')
              )
              .join('')
        )
      );
    },
    trophy: (c, d, h, b) =>
      box(-34, 40 + b, 68, 24, 6, INK) +
      P(
        '#a8691a',
        'M-12 ' +
          n1(-18 - h) +
          'H12L16 ' +
          n1(24 + b) +
          'Q22 ' +
          n1(30 + b) +
          ' 30 ' +
          n1(42 + b) +
          'H-30Q-22 ' +
          n1(30 + b) +
          '-16 ' +
          n1(24 + b) +
          'Z'
      ) +
      rise(
        h,
        L('#a8691a', 22, 'M-40-104C-96-110-84-42-30-40M40-104C96-110 84-42 30-40') +
          L('#f6b73c', 12, 'M-40-104C-96-110-84-42-30-40M40-104C96-110 84-42 30-40') +
          P('#a8691a', 'M-58-128H58C58-50 36-12 0-12S-58-50-58-128Z') +
          P('#f6b73c', 'M-52-124H52C51-54 32-18 0-18S-51-54-52-124Z') +
          ell(0, -126, 57, 12, '#a8691a') +
          ell(0, -126, 50, 8, '#7c4a10') +
          L('#ffe19a', 9, 'M-36-102Q-34-66-20-46') +
          spark(6, -70, 0.85, WHITE)
      ),
    megaphone: (c, d, h) =>
      box(-13, -40 - h, 26, 96 + h, 11, c.deep) +
      rise(
        h,
        g(
          'scale(' + d + ' 1)',
          g(
            'rotate(-14 0 -58)',
            P(c.deep, 'M-44-86L30-88L132-138V22L30-28L-44-30Z') +
              P(c.brand, 'M-38-80L32-82L126-128V12L32-34L-38-36Z') +
              P(c.lit, 'M-34-76L34-78L122-120V-104L34-66L-34-64Z') +
              ell(130, -58, 24, 80, c.deep) +
              ell(130, -58, 18, 72, c.on) +
              ell(131, -58, 9, 36, c.brand) +
              box(-60, -84, 24, 52, 9, c.deep)
          ) + L(c.brand, 10, 'M176-118L204-134M186-72H218M178-26L204-12')
        )
      ),
  };
  // Held in both hands, about the middle.
  const BOTH = {
    book: (c) =>
      [-1, 1]
        .map((d) =>
          g(
            'scale(' + d + ' 1)',
            P(c.deep, 'M-3-66Q48-92 108-82V72Q48 62-3 90Z') +
              P('#fffdfa', 'M0-60Q48-84 102-76V62Q48 54 0 80Z') +
              P(c.brand, 'M-3-54Q48-80 108-70V78Q48 68-3 96Z') +
              P(c.lit, 'M88-70Q98-71 108-70V78Q98 76 88 76Z')
          )
        )
        .join('') +
      box(-8, -58, 16, 152, 5, c.deep) +
      spark(-52, 2, 0.95, c.on),
    laptop: (c) =>
      box(-112, 60, 224, 17, 8, c.deep) +
      P(c.deep, 'M-113-74Q-113-86-101-86H101Q113-86 113-74V64H-113Z') +
      P(c.brand, 'M-107-72Q-107-80-99-80H99Q107-80 107-72V58H-107Z') +
      P(c.lit, 'M-107-72Q-107-80-99-80H-33L-107 40Z', ' opacity=".5"') +
      spark(0, -10, 1.05, c.on) +
      box(-118, 62, 236, 10, 5, c.lit),
    heart: () =>
      g(
        'scale(3.1)',
        P('#a52647', 'M0 25C-56-8-17-44 0-20C17-44 56-8 0 25Z') +
          P('#e0506f', 'M0 21C-50-9-15-39 0-15C15-39 50-9 0 21Z') +
          L('#ff9fb2', 3.4, 'M-24-13Q-21-22-12-22')
      ),
    gift: (c) =>
      box(-78, -46, 156, 118, 9, c.deep) +
      box(-73, -42, 146, 108, 6, c.brand) +
      box(-86, -76, 172, 42, 9, c.deep) +
      box(-81, -72, 162, 33, 6, c.lit) +
      box(-14, -72, 28, 138, 2, c.on) +
      [-1, 1]
        .map((d) =>
          g(
            'scale(' + d + ' 1)',
            P(c.deep, 'M0-74C18-126 74-126 66-92C62-74 26-70 0-70Z') +
              P(c.on, 'M3-77C20-119 68-120 61-94C57-79 27-76 3-77Z') +
              P(c.deep, 'M14-82C26-103 52-107 50-95C48-86 28-83 14-82Z')
          )
        )
        .join('') +
      box(-13, -92, 26, 26, 9, c.on),
    sign: (c) =>
      box(-150, -78, 300, 160, 18, c.deep) +
      box(-146, -78, 292, 152, 15, c.brand) +
      box(-131, -64, 262, 124, 7, '#fffaf0'),
  };

  // ── round the neck ─────────────────────────────────────────────────────────
  // Where each thing lies on the body, in the frame of the chest. The drawing and the 3D figure read the same places.
  /** Two turns of knitted wool, the end that hangs from under the lower one and the turn that holds the end. */
  function scarf(sp, D) {
    const low = D.loop({ front: D.rise(D.throat - 0.24), side: 24, back: 2, lift: 0.24 }),
      [x, y] = low[3],
      hang = (dx, h, o) => D.front(x + dx, h, o),
      T = D.throat;
    return {
      low,
      high: D.loop({ front: D.rise(D.throat + 0.14), side: 34, back: 14, lift: 0.2 }),
      tail: [
        [...hang(0, y - 0.1, 0.3), 0.36],
        [...hang(0.02, y - 0.62, 0.26), 0.42],
        [...hang(0.05, T - 1.3, 0.17), 0.47],
        [...hang(0.06, T - 1.92, 0.16), 0.5],
      ],
      knot: [
        [...hang(-0.1, y + 0.36, 0.3), 0.3],
        [...hang(0.02, y, 0.44), 0.36],
        [...hang(0.05, y - 0.32, 0.3), 0.3],
      ],
    };
  }
  /** A square of cloth folded into a triangle: its two lower edges, the roll round the neck, two sagging folds and the knot behind. */
  function bandana(sp, D) {
    const T = D.throat,
      tip = D.front(0, T - 1.4),
      w = sp.rn + 0.36,
      sides = [1, -1].map((d) => D.plane(tip, [d * w, 0.8, 0.2], [0, 0.1, -sp.rc])),
      roll = D.loop({ front: D.rise(T + 0.16), side: 36, back: 10, lift: 0.1 }),
      sag = (x, y0, y1) =>
        [-1, -0.5, 0, 0.5, 1].map((u) => [
          ...D.front(u * x, y0 + (y1 - y0) * (1 - u * u), 0.06),
          0.09 + 0.05 * (1 - u * u),
        ]),
      k = roll[roll.length >> 1];
    return {
      tip,
      sides,
      roll,
      folds: [sag(sp.rn * 0.95, T + 0.26, T - 0.32), sag(sp.rn * 0.8, T + 0.1, T - 0.72)],
      knot: [k[0], k[1] - 0.05, k[2] - 0.12],
    };
  }
  const WING = 'M2-12C18-34 48-44 62-35C71-22 71 22 62 35C48 44 18 34 2 12Z';
  function bowTie(sp, D) {
    const band = D.loop({ front: D.rise(D.throat), side: 32, back: 8, lift: 0.04 }),
      q = D.front(0, band[0][1] - 0.12, 0.2);
    return { band, bow: [...q, 0, 0, -8] };
  }
  /** The part of a cape that lies on the shoulders: it closes at the throat and falls away over the arms. `ends` stop it at the top of the arm. */
  function yoke(sp, D) {
    const at0 = D.front(0, D.throat - 0.32),
      sides = [1, -1].map((d) =>
        D.plane(at0, [d * (sp.sw + 0.25), 0.7, 0.15], [d * 0.2, -1.2, -sp.rc - 0.6])
      ),
      ends = [1, -1].map((d) => ({
        n: Sculpt.unit([-d, 0.35, 0]),
        o: [d * (sp.sw + 0.55), 0.5, 0],
      }));
    return { sides, ends, clasp: [at0[0], at0[1] + 0.12, at0[2] + 0.14, 0, 0, -8] };
  }
  /** A closed outline on the page as a measure of distance, for Flat.solid. */
  function sheet(pts) {
    const X = pts.map((q) => q[0]),
      Y = pts.map((q) => q[1]),
      n = pts.length;
    return {
      box: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)],
      at(x, y, w = 0) {
        let d = 1e9,
          s = 1;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const ex = X[j] - X[i],
            ey = Y[j] - Y[i],
            wx = x - X[i],
            wy = y - Y[i],
            t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))),
            bx = wx - ex * t,
            by = wy - ey * t;
          d = Math.min(d, bx * bx + by * by);
          if (y >= Y[i] === y < Y[j] && ex * wy > ey * wx === y >= Y[i]) s = -s;
        }
        return s * Math.sqrt(d) - w;
      },
    };
  }
  /**
   * What goes round the neck, drawn flat. `ahead` measures the arms and hands that are nearer to us than the cloth, and `head` the head,
   * whose shade falls on the cloth. `art` lies over the shoulders, `rear` and `cape` go behind the body.
   */
  function neckwear(sp, J, F, st, c, ahead, head, ink) {
    const w = st.wear,
      D = Figure.drape(J, F),
      C = J.chest,
      px = (p) => see(at(C, p[0], p[1], p[2])),
      looks = (n) => Flat.facing(dir(C, ...n)),
      tone = { fur: c.brand, dark: c.deep, shade: mixed(c.brand, c.deep, 0.34) },
      boxes = [],
      pieces = [];
    /** The stretch of a loop that faces us, or the rest of it, as one round cord. */
    const cord = (loop, r, rear) => {
      const n = loop.length,
        seen = (i) => looks(loop[(i + n) % n][4]) > -0.12;
      let from = 0,
        to = 0;
      while (from > -n / 2 && seen(from - 1)) from--;
      while (to < n / 2 && seen(to + 1)) to++;
      if (rear) [from, to] = [to, from + n];
      const run = Array.from({ length: to - from + 1 }, (_, i) => loop[(from + i + n) % n]);
      if (run.length < 2) return null;
      return {
        t: 'T',
        k: 0,
        root: 0,
        run,
        beads: run.map((q, i) => {
          const v = px(q);
          return [v[0], v[1], r * S, i / (run.length - 1), v[2], q];
        }),
      };
    };
    const lay2 = (g, col = tone, light = [5, 8]) => {
      boxes.push(g.box);
      pieces.push(g);
      const q = Flat.solid(g, col, { light });
      // The head throws its shade on the cloth as it does on the chest.
      return (
        q.art +
        (head
          ? P(
              c.deep,
              Trace.shape(
                (x, y) => Math.max(g.at(x, y), head.at(x - 5, y - 18)),
                Flat.boxOf(g.box, 6)
              ),
              ' opacity=".24"'
            )
          : '')
      );
    };
    const stroke = (col, wide, pts, more = '') => {
      // A fold is a line that thins out at both ends.
      const run = pts,
        L1 = [],
        L2 = [];
      run.forEach((q, i) => {
        const a = run[Math.max(0, i - 1)],
          b = run[Math.min(run.length - 1, i + 1)],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          h = (wide / 2) * Math.sin((Math.PI * i) / (run.length - 1));
        L1.push([q[0] - ((b[1] - a[1]) / l) * h, q[1] + ((b[0] - a[0]) / l) * h]);
        L2.unshift([q[0] + ((b[1] - a[1]) / l) * h, q[1] - ((b[0] - a[0]) / l) * h]);
      });
      return P(
        col,
        Trace.through([
          [...L1[0], 1],
          ...L1.slice(1, -1),
          [...L1[L1.length - 1], 1],
          ...L2.slice(1, -1),
        ]),
        more
      );
    };
    let art = '',
      rear = '',
      cape = '';
    const behind = (loop, r) => {
      const q = cord(loop, r, true);
      return q ? Flat.solid(Flat.group([q], 0), tone, { light: [6, 10] }).art : '';
    };
    /** Cloth between a lower edge on the skin, which runs from one side to the other, and the head. */
    const spread = (lower) => {
      const pts = [];
      for (const d of [1, -1]) {
        const side = lower(d),
          list = [];
        for (const [p, n] of side) {
          if (looks(n) < 0) break;
          list.push(px(p));
        }
        const top = side[Math.max(0, list.length - 1)][0],
          high = [px([top[0] * 0.94, top[1] + 0.35, top[2] * 0.9]), px([top[0] * 0.5, 1.2, 0.3])];
        if (d > 0) pts.push(...list, ...high);
        else pts.push(...high.reverse(), ...list.slice(1).reverse());
      }
      return pts;
    };
    if (w === 'scarf') {
      const { high, low, knot, tail } = scarf(sp, D),
        knit = (q) =>
          q.beads
            .slice(1)
            .map((b, i) => {
              const a = q.beads[i],
                l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
                [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
                [u, v] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l],
                h = b[2] * 0.7;
              return stroke(
                c.deep,
                4.2,
                [-1, -0.4, 0.2, 1].map((t) => [
                  x + u * h * t + v * 5 * (1 - t * t),
                  y + v * h * t - u * 5 * (1 - t * t),
                ]),
                ' opacity=".5"'
              );
            })
            .join('');
      rear = behind(high, 0.32) + behind(low, 0.32);
      const [a, b] = [high, low].map((q) => cord(q, 0.34));
      art += lay2(Flat.group([a], 0)) + knit(a);
      const T = tail.map(([x, y, z, r]) => {
          const v = px([x, y, z]);
          return [v[0], v[1], r * S];
        }),
        end = T[T.length - 1],
        up = T[T.length - 2],
        l = Math.hypot(end[0] - up[0], end[1] - up[1]) || 1,
        [vx, vy] = [(end[0] - up[0]) / l, (end[1] - up[1]) / l],
        [ux, uy] = [-vy, vx],
        W = end[2],
        spotOn = (s, t) => [end[0] + ux * W * s + vx * t, end[1] + uy * W * s + vy * t];
      // Soft wool at the end, then the band with its two stripes over the roots of the wool.
      for (const s of [-0.78, -0.39, 0, 0.39, 0.78]) {
        const [p, q] = [spotOn(s, 2), spotOn(s * 1.12, 26)];
        art +=
          L(c.deep, 13, 'M' + n1(p[0]) + ' ' + n1(p[1]) + 'L' + n1(q[0]) + ' ' + n1(q[1])) +
          L(c.on, 7.5, 'M' + n1(p[0]) + ' ' + n1(p[1]) + 'L' + n1(q[0]) + ' ' + n1(q[1]));
      }
      const edgeOf = (s) =>
          T.map((q, i) => {
            const o = T[Math.min(T.length - 1, i + 1)],
              p = T[Math.max(0, i - 1)],
              m = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1;
            return [q[0] - ((o[1] - p[1]) / m) * q[2] * s, q[1] + ((o[0] - p[0]) / m) * q[2] * s];
          }),
        band = sheet([...edgeOf(-1), ...edgeOf(1).reverse()]);
      art += lay2(band, tone, [5, 6]);
      for (const t of [-13, -31]) {
        const [p, m, q] = [spotOn(-0.94, t), spotOn(0, t + 4), spotOn(0.94, t)];
        art +=
          '<path fill="none" stroke="' +
          c.on +
          '" stroke-width="8" d="M' +
          n1(p[0]) +
          ' ' +
          n1(p[1]) +
          'Q' +
          n1(m[0]) +
          ' ' +
          n1(m[1]) +
          ' ' +
          n1(q[0]) +
          ' ' +
          n1(q[1]) +
          '"/>';
      }
      art += lay2(Flat.group([b], 0)) + knit(b);
      const k = knot.map(([x, y, z, r]) => {
        const v = px([x, y, z]);
        return [v[0], v[1], r * S, 0, v[2]];
      });
      art +=
        lay2(Flat.group([{ t: 'T', k: 0, root: 0, beads: k }], 0), tone, [5, 7]) +
        stroke(
          c.deep,
          4,
          k.map((q) => [q[0] - 3, q[1]]),
          ' opacity=".5"'
        );
    }
    if (w === 'bandana') {
      const { sides, roll, folds } = bandana(sp, D),
        cloth = sheet(
          spread((d) =>
            D.edge(sides[d > 0 ? 0 : 1], 0, d * 112, 12, 0.1).map((p, i) => {
              const a = (d * 112 * i * Math.PI) / 11 / 180;
              return [p, [Math.sin(a), 0, Math.cos(a)]];
            })
          )
        );
      rear = behind(roll, 0.17);
      art += lay2(cloth);
      let dots = '';
      for (let j = -5; j <= 1; j++)
        for (let i = -4; i <= 4; i++) {
          const v = j * 0.36,
            a = ((i + (j % 2 ? 0.5 : 0)) * 0.5) / sp.rc,
            n = [Math.sin(a), 0, Math.cos(a)];
          if (looks(n) < 0.3) continue;
          const p = D.front(Math.sin(a) * sp.rc, v, 0.1),
            q = px(p);
          if (cloth.at(q[0], q[1]) < -9)
            dots += Flat.lay(frame(C, ...p, 0, (a * 180) / Math.PI, 0), ell(0, 0, 5.6, 5.6, c.on));
        }
      art += folds.map((f) => stroke(c.deep, 5.5, f.map(px), ' opacity=".6"')).join('') + dots;
      art += lay2(Flat.group([cord(roll, 0.17)], 0), tone, [4, 6]);
    }
    if (w === 'bow-tie') {
      const { band, bow } = bowTie(sp, D),
        f = frame(C, ...bow),
        wing = Clay.flatten(WING, 6),
        page = (x, y, z = 0) => see(at(f, x / S, y / S, z));
      rear = behind(band, 0.12);
      art += lay2(
        Flat.group([cord(band, 0.12)], 0),
        { fur: mixed(c.brand, c.deep, 0.5), dark: c.deep, shade: c.deep },
        [3, 4]
      );
      for (const d of [-1, 1]) {
        art += lay2(sheet(wing.map(([x, y]) => page(d * x, -y))), tone, [6, 12]);
        for (const [y0, x1, y1] of [
          [6, 38, 14],
          [-5, 32, -10],
        ])
          art += stroke(
            c.deep,
            5,
            [0.0, 0.33, 0.66, 1].map((t) => page(d * (12 + (x1 - 12) * t), y0 + (y1 - y0) * t)),
            ' opacity=".7"'
          );
      }
      art += lay2(
        sheet(
          [
            [-13, -13],
            [-9, -17],
            [0, -18],
            [9, -17],
            [13, -13],
            [14, 0],
            [13, 13],
            [9, 17],
            [0, 18],
            [-9, 17],
            [-13, 13],
            [-14, 0],
          ].map(([x, y]) => page(x, y, 0.1))
        ),
        tone,
        [4, 7]
      );
    }
    if (w === 'cape') {
      const { sides, ends, clasp } = yoke(sp, D),
        strips = Figure.cloak(J, F, D).map((s) => s.map((q) => see(q))),
        n = strips.length,
        line = (s, per = 5) => {
          const o = [];
          for (let i = 0; i < 3; i++)
            for (let j = i ? 1 : 0; j <= per; j++) {
              const t = j / per,
                [a, b, d, e] = [s[Math.max(0, i - 1)], s[i], s[i + 1], s[Math.min(3, i + 2)]];
              o.push(
                [0, 1].map(
                  (k) =>
                    0.5 *
                    (2 * b[k] +
                      (d[k] - a[k]) * t +
                      (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t +
                      (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t)
                )
              );
            }
          return o;
        },
        // From in front we look at the lining.
        inner =
          Flat.facing(dir(C, 0, 0, 1)) > 0.45
            ? {
                fur: mixed(c.brand, c.deep, 0.24),
                dark: c.deep,
                shade: mixed(c.brand, c.deep, 0.62),
              }
            : tone,
        // In a few breadths, so that cloth that folds over itself leaves no hole.
        runs = strips.map((s) => line(s)),
        step = (n - 1) / 4,
        parts = [0, 1, 2, 3]
          .map((e) => e * step)
          .map((i) =>
            sheet([
              ...runs[i],
              ...strips.slice(i + 1, i + step).map((s) => s[3]),
              ...runs[i + step].slice().reverse(),
              ...strips
                .slice(i + 1, i + step)
                .reverse()
                .map((s) => s[0]),
            ])
          ),
        g = {
          box: [0, 1, 2, 3].map((k) =>
            (k < 2 ? Math.min : Math.max)(...parts.map((e) => e.box[k]))
          ),
          at: (x, y, w = 0) => parts.reduce((d, e) => Math.min(d, e.at(x, y)), 1e9) - w,
        };
      boxes.push(g.box);
      cape = Flat.solid(g, inner, { light: [8, 12] }).art;
      for (const u of [0.13, 0.33, 0.54, 0.7, 0.9])
        cape += stroke(c.deep, 9, runs[Math.round(u * (n - 1))].slice(3), ' opacity=".75"');
      const cloth = sheet(
        spread((d) =>
          D.edge(sides[d > 0 ? 0 : 1], 0, d * 112, 14, 0.1).map((p, i) => {
            const a = (d * 112 * i * Math.PI) / 13 / 180,
              e = ends[d > 0 ? 0 : 1],
              over = (p[0] - e.o[0]) * e.n[0] + (p[1] - e.o[1]) * e.n[1];
            return [p, over < 0 ? [0, 0, -1] : [Math.sin(a), 0, Math.cos(a)]];
          })
        )
      );
      art += lay2(cloth);
      const o = px([clasp[0], clasp[1], clasp[2]]);
      art +=
        ell(o[0], o[1], 17, 17, c.deep) +
        ell(o[0], o[1], 12, 12, '#ffcb57') +
        ell(o[0] - 3.5, o[1] - 4, 4, 3.4, '#fff0c2');
    }
    if (ahead && pieces.length) {
      // An arm in front of the cloth is cut out of it, outline and all, and the outline is drawn again along the cut, for the arm has
      // none where it was drawn as one with the chest.
      const all = (x, y) => pieces.reduce((d, g) => Math.min(d, g.at(x, y)), 1e9),
        box = Flat.boxOf(
          [0, 1, 2, 3].map((k) => (k < 2 ? Math.min : Math.max)(...pieces.map((g) => g.box[k]))),
          30
        ),
        hole = Trace.shape((x, y) => ahead.at(x, y - Flat.DROP, Flat.EDGE - 0.8), box),
        line = Trace.shape(
          (x, y) =>
            Math.max(ahead.at(x, y - Flat.DROP, Flat.EDGE), 0.6 - ahead.at(x, y, 0), all(x, y) - 7),
          box
        ),
        id = 'fauna-worn' + st.tag;
      if (hole)
        art =
          '<clipPath id="' +
          id +
          '"><path clip-rule="evenodd" d="M' +
          [
            n1(box.x0) + ' ' + n1(box.y0),
            n1(box.x1) + ' ' + n1(box.y0),
            n1(box.x1) + ' ' + n1(box.y1),
            n1(box.x0) + ' ' + n1(box.y1),
          ].join('L') +
          'Z' +
          hole +
          '"/></clipPath><g clip-path="url(#' +
          id +
          ')">' +
          art +
          '</g>' +
          P(ink, line);
    }
    return { art, rear, cape, boxes };
  }

  // ── things to wear ─────────────────────────────────────────────────────────
  const eyesOf = (sp, face, soft = 0.45, lift = 0.1) =>
    [-1, 1].map((d) => face.lay(d * sp.eye.x, sp.eye.y, soft, lift));
  function glasses(sp, J, face, c, dark) {
    const R = sp.eye.r * S * 1.24,
      [a, b] = eyesOf(sp, face),
      rim = dark ? c.brand : c.brand;
    let art = '';
    for (const [d, f] of [
      [-1, a],
      [1, b],
    ]) {
      const lens = Trace.through([
        [-R, -R * 0.52],
        [-R * 0.42, -R * 0.94],
        [R * 0.42, -R * 0.94],
        [R, -R * 0.52],
        [R * 0.92, R * 0.44],
        [R * 0.36, R * 0.96],
        [-R * 0.36, R * 0.96],
        [-R * 0.92, R * 0.44],
      ]);
      art += lay(
        f,
        (dark
          ? P('#171b2b', lens) +
            P(
              '#3c4668',
              Trace.through([
                [-R * 0.7, R * 0.1],
                [-R * 0.36, -R * 0.72, 1],
                [R * 0.1, -R * 0.8, 1],
                [-R * 0.3, R * 0.62, 1],
              ]),
              ' opacity=".75"'
            )
          : L(
              WHITE,
              5,
              'M' +
                n1(-R * 0.62) +
                ' ' +
                n1(-R * 0.36) +
                'Q' +
                n1(-R * 0.52) +
                ' ' +
                n1(-R * 0.7) +
                ' ' +
                n1(-R * 0.16) +
                ' ' +
                n1(-R * 0.72)
            )) +
          L(c.deep, 15, lens) +
          L(rim, 9, lens)
      );
      const p = see(at(f, (d * R) / S, 0.18, 0)),
        q = see(at(J.head, d * face.side(sp.eye.y + 0.16) * 0.985, sp.eye.y - 0.02, 1.15));
      art +=
        L(c.deep, 13, 'M' + n1(p[0]) + ' ' + n1(p[1]) + 'L' + n1(q[0]) + ' ' + n1(q[1])) +
        L(rim, 7.5, 'M' + n1(p[0]) + ' ' + n1(p[1]) + 'L' + n1(q[0]) + ' ' + n1(q[1]));
    }
    const p = see(at(a, R / S, 0.2, 0.02)),
      q = see(at(b, -R / S, 0.2, 0.02)),
      m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 11],
      w =
        'M' +
        n1(p[0]) +
        ' ' +
        n1(p[1]) +
        'Q' +
        n1(m[0]) +
        ' ' +
        n1(m[1]) +
        ' ' +
        n1(q[0]) +
        ' ' +
        n1(q[1]);
    return art + L(c.deep, 14, w) + L(rim, 8, w);
  }
  /** Where a hat sits: on top of the skull, tipped a little back. */
  const crown = (sp, J) =>
    frame(
      J.head,
      0,
      Math.max(...sp.skull.map((q) => q[1] + q[4])) + (sp.curl ? 0.42 : 0),
      sp.curl ? 0.35 : 0.1
    );
  const HATS = {
    cap(sp, J, c) {
      const w = sp.hat * S * 1.12,
        f = crown(sp, J),
        h = w * 0.86;
      return lay(
        f,
        P(
          c.deep,
          'M' +
            n1(-w - 5) +
            ' 34C' +
            n1(-w - 8) +
            ' ' +
            n1(-h * 0.7) +
            ' ' +
            n1(-w * 0.5) +
            ' ' +
            n1(-h - 5) +
            ' 0 ' +
            n1(-h - 5) +
            'S' +
            n1(w + 8) +
            ' ' +
            n1(-h * 0.7) +
            ' ' +
            n1(w + 5) +
            ' 34Q0 6 ' +
            n1(-w - 5) +
            ' 34Z'
        ) +
          P(
            c.brand,
            'M' +
              n1(-w) +
              ' 24C' +
              n1(-w - 2) +
              ' ' +
              n1(-h * 0.66) +
              ' ' +
              n1(-w * 0.48) +
              ' ' +
              n1(-h) +
              ' 0 ' +
              n1(-h) +
              'S' +
              n1(w + 2) +
              ' ' +
              n1(-h * 0.66) +
              ' ' +
              n1(w) +
              ' 24Q0-4 ' +
              n1(-w) +
              ' 24Z'
          ) +
          L(
            c.deep,
            4,
            'M' +
              n1(-w * 0.42) +
              ' 8Q' +
              n1(-w * 0.5) +
              ' ' +
              n1(-h * 0.7) +
              ' 0 ' +
              n1(-h) +
              'Q' +
              n1(w * 0.5) +
              ' ' +
              n1(-h * 0.7) +
              ' ' +
              n1(w * 0.42) +
              ' 8'
          ) +
          ell(0, -h - 1, 12, 7, c.deep) +
          spark(0, -h * 0.42, 0.86, c.on) +
          P(
            c.deep,
            'M' +
              n1(-w * 0.98) +
              ' 22Q0-14 ' +
              n1(w * 0.98) +
              ' 22Q' +
              n1(w * 1.12) +
              ' 50 ' +
              n1(w * 0.7) +
              ' 58Q0 34 ' +
              n1(-w * 0.7) +
              ' 58Q' +
              n1(-w * 1.12) +
              ' 50 ' +
              n1(-w * 0.98) +
              ' 22Z'
          ) +
          P(
            c.lit,
            'M' +
              n1(-w * 0.9) +
              ' 24Q0-8 ' +
              n1(w * 0.9) +
              ' 24Q' +
              n1(w * 0.98) +
              ' 42 ' +
              n1(w * 0.66) +
              ' 48Q0 26 ' +
              n1(-w * 0.66) +
              ' 48Q' +
              n1(-w * 0.98) +
              ' 42 ' +
              n1(-w * 0.9) +
              ' 24Z'
          )
      );
    },
    'party-hat'(sp, J, c) {
      const f = crown(sp, J),
        w = Math.min(sp.hat, 1.5) * S * 0.86,
        h = w * 2.15;
      return lay(
        frame(f, 0, 0, 0, -4),
        P(
          c.deep,
          'M' +
            n1(-w - 6) +
            ' 24L-7 ' +
            n1(-h - 4) +
            'Q0 ' +
            n1(-h - 11) +
            ' 7 ' +
            n1(-h - 4) +
            'L' +
            n1(w + 6) +
            ' 24Q0 52 ' +
            n1(-w - 6) +
            ' 24Z'
        ) +
          P(
            c.brand,
            'M' + n1(-w) + ' 19L-4 ' + n1(-h) + 'H4L' + n1(w) + ' 19Q0 43 ' + n1(-w) + ' 19Z'
          ) +
          P(
            c.on,
            'M' +
              n1(-w * 0.72) +
              ' ' +
              n1(-h * 0.2) +
              'Q' +
              n1(w * 0.1) +
              ' ' +
              n1(-h * 0.08) +
              ' ' +
              n1(w * 0.54) +
              ' ' +
              n1(-h * 0.4) +
              'L' +
              n1(w * 0.42) +
              ' ' +
              n1(-h * 0.53) +
              'Q0 ' +
              n1(-h * 0.24) +
              ' ' +
              n1(-w * 0.6) +
              ' ' +
              n1(-h * 0.36) +
              'Z'
          ) +
          ell(-w * 0.3, 12, 8, 8, '#ffcb57') +
          ell(w * 0.34, 4, 8, 8, '#ffcb57') +
          ell(-2, -h * 0.62, 7, 7, '#ffcb57') +
          Array.from({ length: 9 }, (_, i) =>
            ell(-w + (i * w) / 4, 23 + 10 * Math.sin((i / 8) * Math.PI), 12, 11, WHITE)
          ).join('') +
          [
            [-13, 2],
            [13, 2],
            [0, -12],
            [-9, -8],
            [9, -8],
            [0, 5],
          ]
            .map(([x, y]) => ell(x, -h - 8 + y, 14, 14, '#ffcb57'))
            .join('') +
          ell(-6, -h - 18, 6, 5, '#ffe6a8')
      );
    },
    beanie(sp, J, c) {
      const f = crown(sp, J),
        w = sp.hat * S * 1.2,
        h = w * 0.8;
      return lay(
        f,
        ell(0, -h - 22, 33, 32, c.deep) +
          ell(0, -h - 24, 28, 27, c.on) +
          P(
            c.deep,
            'M' +
              n1(-w - 5) +
              ' 30C' +
              n1(-w - 6) +
              ' ' +
              n1(-h * 0.7) +
              ' ' +
              n1(-w * 0.56) +
              ' ' +
              n1(-h - 6) +
              ' 0 ' +
              n1(-h - 6) +
              'S' +
              n1(w + 6) +
              ' ' +
              n1(-h * 0.7) +
              ' ' +
              n1(w + 5) +
              ' 30Z'
          ) +
          P(
            c.brand,
            'M' +
              n1(-w) +
              ' 28C' +
              n1(-w) +
              ' ' +
              n1(-h * 0.66) +
              ' ' +
              n1(-w * 0.54) +
              ' ' +
              n1(-h) +
              ' 0 ' +
              n1(-h) +
              'S' +
              n1(w) +
              ' ' +
              n1(-h * 0.66) +
              ' ' +
              n1(w) +
              ' 28Z'
          ) +
          [-0.55, 0, 0.55]
            .map((t) =>
              L(
                c.deep,
                4,
                'M' +
                  n1(w * t * 1.1) +
                  ' 14Q' +
                  n1(w * t * 1.15) +
                  ' ' +
                  n1(-h * 0.5) +
                  ' ' +
                  n1(w * t * 0.42) +
                  ' ' +
                  n1(-h * 0.94)
              )
            )
            .join('') +
          P(
            c.deep,
            'M' +
              n1(-w * 1.06) +
              ' 10Q0-16 ' +
              n1(w * 1.06) +
              ' 10Q' +
              n1(w * 1.16) +
              ' 34 ' +
              n1(w * 1.04) +
              ' 54Q0 26 ' +
              n1(-w * 1.04) +
              ' 54Q' +
              n1(-w * 1.16) +
              ' 34 ' +
              n1(-w * 1.06) +
              ' 10Z'
          ) +
          P(
            c.lit,
            'M' +
              n1(-w * 1.02) +
              ' 14Q0-11 ' +
              n1(w * 1.02) +
              ' 14Q' +
              n1(w * 1.09) +
              ' 32 ' +
              n1(w * 1) +
              ' 46Q0 19 ' +
              n1(-w * 1) +
              ' 46Q' +
              n1(-w * 1.09) +
              ' 32 ' +
              n1(-w * 1.02) +
              ' 14Z'
          )
      );
    },
    graduate(sp, J, c) {
      const f = crown(sp, J),
        w = sp.hat * S * 0.98;
      return lay(
        f,
        P(INK, 'M' + n1(-w) + ' 22V-34H' + n1(w) + 'V22Q0 46 ' + n1(-w) + ' 22Z') +
          P(
            '#3a4160',
            'M' + n1(-w + 6) + ' 12V-20H' + n1(w - 6) + 'V12Q0 34 ' + n1(-w + 6) + ' 12Z'
          ) +
          P(INK, 'M0-92L' + n1(w * 1.62) + '-42L0 10L' + n1(-w * 1.62) + '-42Z') +
          P('#4a5276', 'M0-86L' + n1(w * 1.5) + '-43L0 2L' + n1(-w * 1.5) + '-43Z') +
          L(c.brand, 6, 'M0-43Q' + n1(w * 0.7) + '-40 ' + n1(w * 1.12) + '-30V18') +
          ell(0, -44, 9, 5, c.brand) +
          P(c.brand, 'M' + n1(w * 1.12 - 9) + ' 18h18l5 34h-28Z') +
          box(w * 1.12 - 10, 12, 20, 12, 5, c.lit)
      );
    },
  };
  /** Over the head from one side to the other, with a cup on each. */
  function headphones(sp, J, face, c, mic) {
    const R = sp.a * 1.0,
      top = Math.max(...sp.skull.map((q) => q[1] + q[4])) + (sp.curl ? 0.62 : sp.tako ? 0.04 : 0.2),
      z = -0.1,
      p = (x, y) => see(at(J.head, x, y, z)),
      a = [
        [-R, -0.1],
        [-R * 0.98, top * 0.62],
        [-R * 0.55, top + 0.16],
        [0, top + 0.16],
        [R * 0.55, top + 0.16],
        [R * 0.98, top * 0.62],
        [R, -0.1],
      ].map(([x, y]) => p(x, y)),
      band =
        'M' +
        n1(a[0][0]) +
        ' ' +
        n1(a[0][1]) +
        'C' +
        [a[1], a[2], a[3]].map((q) => n1(q[0]) + ' ' + n1(q[1])).join(' ') +
        'C' +
        [a[4], a[5], a[6]].map((q) => n1(q[0]) + ' ' + n1(q[1])).join(' ');
    let art = L(c.deep, 25, band) + L(c.brand, 16, band);
    const cup = (d) => {
      const f = frame(J.head, d * R * 1.0, -0.18, 0.15, 0, d * 52, 0);
      return lay(
        f,
        box(-31, -44, 62, 88, 27, c.deep) +
          box(-25, -39, 50, 77, 22, c.brand) +
          box(-14, -25, 28, 50, 13, c.lit)
      );
    };
    // A cup the head has turned away sits behind the cheek, and so does its end of the microphone arm.
    const far = (d) => Flat.facing(Sculpt.dir(J.head, d, 0, 0)) < -0.16;
    let back = '';
    for (const d of [-1, 1])
      if (far(d)) back += cup(d);
      else art += cup(d);
    if (mic) {
      const q = [
          at(J.head, -R * 1.02, -0.7, 0.4),
          at(J.head, -R * 0.86, -1.62, 1.9),
          at(J.head, -0.95, sp.mouth.y - 0.42, sp.c + 0.12),
        ].map(see),
        curve = ([a, b, d]) =>
          'M' +
          n1(a[0]) +
          ' ' +
          n1(a[1]) +
          'Q' +
          n1(b[0]) +
          ' ' +
          n1(b[1]) +
          ' ' +
          n1(d[0]) +
          ' ' +
          n1(d[1]),
        arm = (w) => L(c.deep, 11, w) + L(c.lit, 5, w),
        half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (far(-1)) back += arm(curve(q));
      const b = half(q[1], q[2]);
      art +=
        arm(curve(far(-1) ? [half(half(q[0], q[1]), b), b, q[2]] : q)) +
        ell(q[2][0], q[2][1], 14, 10, c.deep) +
        ell(q[2][0] - 1, q[2][1] - 1, 9, 6, c.lit);
    }
    return { back, art };
  }
  /**
   * Tako's headset: the same band, cups and microphone arm as in 3D, seen from where the drawing is seen. What the head hides goes in
   * `back`, so the band runs round behind a turned head and never over the face.
   */
  function headset(sp, J, face, c, mic) {
    const H = J.head,
      lit = [0, 1, 2].map((i) => H[i * 3 + 1] * Math.sin(0.1222) + H[i * 3 + 2] * Math.cos(0.1222)),
      /** Is there any head between this point and us? */
      hidden = (p) =>
        sp.skull.some(([x, y, z, a, b, e]) => {
          const o = [(p[0] - x) / a, (p[1] - y) / b, (p[2] - z) / e],
            v = [lit[0] / a, lit[1] / b, lit[2] / e],
            A = v[0] ** 2 + v[1] ** 2 + v[2] ** 2,
            B = o[0] * v[0] + o[1] * v[1] + o[2] * v[2],
            D = B * B - A * (o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1);
          return D > 0 && -B + Math.sqrt(D) > 0;
        }),
      path = (list) => {
        const q = list.map((p) => see(at(H, ...p))),
          m = (a, b) => n1((a[0] + b[0]) / 2) + ' ' + n1((a[1] + b[1]) / 2),
          n = q.length - 1;
        return (
          'M' +
          n1(q[0][0]) +
          ' ' +
          n1(q[0][1]) +
          q
            .slice(1, n)
            .map(
              (v, i) =>
                'Q' +
                n1(v[0]) +
                ' ' +
                n1(v[1]) +
                ' ' +
                (i === n - 2 ? n1(q[n][0]) + ' ' + n1(q[n][1]) : m(v, q[i + 2]))
            )
            .join('')
        );
      },
      /** The stretches of a line that are in front of the head, each going on a little way past the edge. */
      seen = (list) => {
        const runs = [];
        list.forEach((p, i) => {
          if (!hidden(p))
            (runs.length && runs[runs.length - 1][1] === i - 1
              ? runs[runs.length - 1]
              : (runs.push([i, i]), runs[runs.length - 1]))[1] = i;
        });
        return runs
          .map(([a, b]) => list.slice(Math.max(0, a - 1), b + 2))
          .filter((l) => l.length > 2);
      };
    const band = Array.from({ length: 45 }, (_, i) => {
        const a = ((-88 + i * 4) * Math.PI) / 180;
        return Kit.out(sp, [0, -0.1, 0.3], [Math.sin(a), Math.cos(a), 0], 0.16);
      }),
      strap = (list) => {
        const d = path(list);
        return L(c.deep, 23, d) + L(c.brand, 14, d);
      };
    let back = strap(band),
      art = seen(band).map(strap).join('');
    /** A drum along the line from one ear to the other, between x0 and x1 out from the head. */
    const drum = (o, d, x0, x1, r, col, w = 9, line = c.deep) => {
      const f = frame(frame(H, o[0], o[1], o[2], 0, d * -10, 0), 0, 0, 0),
        pts = [x0, x1]
          .flatMap((x) =>
            Array.from({ length: 22 }, (_, i) => {
              const a = (i / 22) * 6.2832,
                k = x === x1 && x1 - x0 > 0.2 ? r * 0.9 : r;
              return see(at(f, d * x, Math.cos(a) * k, Math.sin(a) * k));
            })
          )
          .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
        half = (l) =>
          l
            .reduce((h, p) => {
              while (
                h.length > 1 &&
                (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) -
                  (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <=
                  0
              )
                h.pop();
              h.push(p);
              return h;
            }, [])
            .slice(0, -1),
        way =
          'M' +
          [...half(pts), ...half([...pts].reverse())]
            .map((p) => n1(p[0]) + ' ' + n1(p[1]))
            .join('L') +
          'Z';
      return (
        (w
          ? '<path fill="' +
            line +
            '" stroke="' +
            line +
            '" stroke-width="' +
            w +
            '" stroke-linejoin="round" d="' +
            way +
            '"/>'
          : '') + P(col, way)
      );
    };
    for (const d of [-1, 1]) {
      const o = Kit.out(sp, [0, -0.15, 0.3], [d, -0.04, 0], 0.16),
        near = Flat.facing(Sculpt.dir(H, d, 0, 0)),
        pad = drum(o, d, -0.26, 0.22, 0.86, '#2b3150', 7, INK),
        shell =
          drum(o, d, 0.2, 0.56, 0.84, c.brand) +
          (near > 0 ? drum(o, d, 0.56, 0.58, 0.46, c.lit, 0) : ''),
        cup = near >= 0 ? pad + shell : shell + pad;
      if (near < -0.3) back += cup;
      else art += cup;
    }
    if (mic) {
      const b = Kit.boom(sp, face),
        list = Array.from({ length: 33 }, (_, i) => {
          const u = i / 4,
            k = Math.min(7, u | 0);
          return b[k].map((v, j) => v + (b[k + 1][j] - v) * (u - k));
        }),
        arm = (l) => {
          const d = path(l);
          return L(c.deep, 12, d) + L(c.lit, 5.5, d);
        },
        tip = see(at(H, ...b[8]));
      if (list.some(hidden)) back += arm(list);
      art +=
        seen(list).map(arm).join('') +
        ell(tip[0], tip[1], 16, 12, c.deep) +
        ell(tip[0], tip[1], 11.5, 7.8, c.brand) +
        ell(tip[0] - 3, tip[1] - 2.5, 5, 2.6, c.lit);
    }
    return { back, art };
  }
  return {
    scarf,
    bandana,
    bowTie,
    yoke,
    neckwear,
    WING,
    ell,
    box,
    g,
    heart,
    spark,
    mixed,
    bright,
    tones,
    HELD,
    BOTH,
    glasses,
    HATS,
    headphones,
    crown,
    HEART,
    SPARK,
    headset,
  };
})();

// ── marks round the head ─────────────────────────────────────────────────────
// Hearts, notes and sparks, placed by angle on an oval that clears the ears. Both mediums read this list.
const Marks = (() => {
  // [what, degrees from straight up, how much further out, size, turn, colour]
  const SETS = {
    stars: [
      ['spark', 42, 0, 0.92, 8, 'gold'],
      ['spark', 62, 0.45, 0.5, -10, 'gold'],
      ['spark', -44, 0.1, 0.68, -8, 'gold'],
      ['spark', 18, 0.5, 0.4, 0, 'brand'],
    ],
    hearts: [
      ['heart', 40, 0, 0.92, 14, 'deep'],
      ['heart', 62, 0.5, 0.56, 22, 'rose'],
      ['heart', 16, 0.45, 0.48, -8, 'rose'],
      ['heart', -44, 0.15, 0.6, -18, 'rose'],
    ],
    idea: [['bulb', 38, 0, 1, 12, 'gold']],
    question: [
      ['question', 36, 0.1, 1, 12, 'brand'],
      ['question', 58, 0.55, 0.58, 22, 'lit'],
    ],
    exclamation: [
      ['bang', 34, 0.1, 1, 14, 'rose'],
      ['bang', 50, 0.2, 0.72, 24, 'rose'],
    ],
    music: [
      ['notes', 38, 0.15, 1, 8, 'brand'],
      ['note', 62, 0.6, 0.86, -10, 'gold'],
      ['note', -46, 0.15, 0.8, -10, 'lit'],
    ],
    sweat: [
      ['drop', -50, 0.25, 0.86, 24, 'sky'],
      ['drop', -76, 0.42, 0.56, 38, 'sky'],
    ],
    zzz: [
      ['zed', 34, 0, 0.6, 8, 'sky'],
      ['zed', 39, 0.95, 0.84, 12, 'sky'],
      ['zed', 43, 2.2, 1.12, 16, 'sky'],
    ],
    confetti: [
      [-72, 0.4, 20, 'brand'],
      [-52, 1.3, -30, 'gold'],
      [-30, 0.7, 60, 'sky'],
      [-14, 1.5, 15, 'rose'],
      [14, 0.8, 10, 'gold'],
      [32, 1.5, -50, 'brand'],
      [50, 0.7, 35, 'rose'],
      [66, 1.4, 80, 'sky'],
      [84, 0.7, -20, 'gold'],
      [-88, 1.5, 15, 'rose'],
      [-104, 0.8, 45, 'gold'],
      [102, 1.4, -35, 'brand'],
      [-62, 2.3, 70, 'sky'],
      [58, 2.4, 25, 'gold'],
      [2, 0.5, -15, 'sky'],
    ].map(([a, d, r, c], i) => [['dot', 'chip', 'curl'][i % 3], a, d, 0.9 + (i % 2) * 0.2, r, c]),
  };
  const COLOURS = { gold: '#f6b73c', rose: '#e0506f', sky: '#5ba9dd' };
  const HATS = {
    'party-hat': [1.15, 3.3],
    graduate: [2.4, 1.5],
    beanie: [1.8, 2.2],
    cap: [1.9, 1.6],
  };
  /**
   * Every mark as { kind, x, y, s, r, c }, in units from the middle of the head, with y up. `spot` says where a
   * point of the head is in the picture, so the marks keep clear of ears that tip and turn with the head.
   */
  function list(sp, accent, c, spot, wear) {
    const e = sp.ears,
      rim = [...sp.skull.map((q) => [q[0], q[1], q[3], q[4]])];
    // The outline to stay clear of: the skull, the ears and the wool.
    for (const d of [-1, 1]) {
      if (e.kind === 'round' || e.kind === 'oval')
        rim.push([d * e.x, e.y, e.r[0] + (e.fluff ? 0.5 : 0), e.r[1] + (e.fluff ? 0.35 : 0)]);
      if (e.kind === 'long')
        rim.push(
          [d * (e.x + 0.2), e.y + 0.1, 1, 1],
          [d * (e.x + 0.5), e.y + 1, 0.9, 0.9],
          [d * (e.x + 0.8), e.y + 1.9, 0.6, 0.6]
        );
      if (e.kind === 'point')
        rim.push([d * (e.x + 0.1), e.y + 0.2, 1, 1], [d * (e.x + 0.4), e.y + 1.1, 0.7, 0.8]);
      if (e.kind === 'drop') rim.push([d * (e.x + 0.9), e.y - 1.2, 1.0, 1.9]);
    }
    if (sp.curl) rim.push([0, 1.9, 2.4, 1.9]);
    if (sp.tako) rim.push([0, 0, sp.a + 0.75, sp.a + 0.5]);
    const hat = HATS[wear];
    if (hat) rim.push([0, sp.b + hat[1] * 0.5 - 0.35, hat[0], hat[1] * 0.62]);
    if (spot) for (const q of rim) [q[0], q[1]] = spot(q[0], q[1]);
    const clear = (x, y, r) =>
      rim.every(([a, b, c0, d0]) => ((x - a) / (c0 + r)) ** 2 + ((y - b) / (d0 + r)) ** 2 >= 1);
    return (SETS[accent] || []).map(([kind, a, d, s, r, col]) => {
      const t = (a * Math.PI) / 180,
        [u, v] = [Math.sin(t), Math.cos(t)],
        c1 = col === 'deep' ? COLOURS.rose : COLOURS[col] || c[col] || c.brand;
      // Sweat sits on the brow; everything else floats clear of the head.
      if (kind === 'drop')
        return { kind, x: u * (sp.a * 0.86 + d), y: v * (sp.b * 0.92 + d), s, r, c: c1, front: 1 };
      let q = 1.5;
      while (q < 9 && !clear(u * q, v * q, size({ kind, s }) * (kind === 'bulb' ? 0.86 : 1) + 0.08))
        q += 0.08;
      return { kind, x: u * (q + d * 0.9), y: v * (q + d * 0.9), s, r, c: c1 };
    });
  }
  const { L, P } = Flat,
    { ell, box, mixed } = Things;
  const SPARK = 'M0-44Q5-7 36 0Q5 6 0 44Q-5 6-36 0Q-5-7 0-44Z',
    Z = 'M-22-22H22L-22 22H22';
  /** One mark drawn flat, about its own middle. */
  const FLAT = {
    spark: (c, k) => P(k, SPARK) + '<g transform="scale(.8)">' + P(c, SPARK) + '</g>',
    heart: (c, k) =>
      '<g transform="scale(1.35)">' +
      P(k, Things.HEART) +
      '<g transform="translate(0 -1) scale(.82)">' +
      P(c, Things.HEART) +
      '</g></g>',
    question: (c, k) =>
      L(k, 25, 'M-22-26C-20-62 34-58 28-20C25-2 2-4 1 17') +
      ell(1, 47, 15, 15, k) +
      L(c, 14, 'M-22-26C-20-62 34-58 28-20C25-2 2-4 1 17') +
      ell(1, 47, 9.5, 9.5, c),
    bang: (c, k) =>
      P(k, 'M-19-50Q-19-66 0-66T19-50L10 12Q8 20 0 20T-10 12Z') +
      ell(0, 43, 16, 16, k) +
      P(c, 'M-13-50Q-13-60 0-60T13-50L5 8Q4 13 0 13T-5 8Z') +
      ell(0, 43, 10.5, 10.5, c),
    note: (c, k) =>
      [
        [k, 24, 21, 16],
        [c, 13, 15.5, 11],
      ]
        .map(
          ([q, w, a, b]) =>
            L(q, w * 0.72, 'M8 30V-34Q30-26 30 0') +
            '<g transform="rotate(-18 -6 32)">' +
            ell(-6, 32, a, b, q) +
            '</g>'
        )
        .join(''),
    notes: (c, k) =>
      [
        [k, 1],
        [c, 0],
      ]
        .map(
          ([q, o]) =>
            L(q, o ? 17 : 8.5, 'M-18 34V-30L38-44V20') +
            L(q, o ? 25 : 16, 'M-18-22L38-36') +
            '<g transform="rotate(-16 -32 36)">' +
            ell(-32, 36, o ? 22 : 17, o ? 17 : 12, q) +
            '</g><g transform="rotate(-16 24 22)">' +
            ell(24, 22, o ? 22 : 17, o ? 17 : 12, q) +
            '</g>'
        )
        .join(''),
    drop: (c, k) =>
      P(k, 'M0-46C30-2 34 36 0 38C-34 36-30-2 0-46Z') +
      P(c, 'M0-34C23 0 26 30 0 32C-26 30-23 0 0-34Z') +
      ell(-8, 16, 5, 8, '#ffffff'),
    zed: (c, k) => L(k, 25, Z) + L(c, 13.5, Z),
    bulb: (c, k) =>
      [0, 45, 90, -45, -90]
        .map((a) => '<g transform="rotate(' + a + ' 0 -8)">' + L(c, 9, 'M0-86V-104') + '</g>')
        .join('') +
      P(k, 'M0-66C34-66 58-42 58-10C58 12 44 24 34 40H-34C-44 24-58 12-58-10C-58-42-34-66 0-66Z') +
      P(c, 'M0-60C31-60 52-38 52-10C52 9 39 20 29 34H-29C-39 20-52 9-52-10C-52-38-31-60 0-60Z') +
      L('#ffe6a8', 10, 'M-32-14Q-30-38-8-42') +
      L(k, 5, 'M-14 34L-20 0Q-10 10 0 0Q10 10 20 0L14 34') +
      box(-27, 38, 54, 14, 6, '#8b93a6') +
      box(-23, 54, 46, 12, 6, '#6d7489'),
    dot: (c) => ell(0, 0, 13, 13, c),
    chip: (c) => box(-17, -10, 34, 20, 5, c),
    curl: (c) => L(c, 9, 'M-24 6Q-12-18 0 0T24-6'),
  };
  const draw = (items, at, px, flip, float) =>
    items
      .map((q, i) => {
        const k = ((q.s * px) / 56).toFixed(3);
        return (
          '<g transform="translate(' +
          Trace.n1(at[0] + q.x * px) +
          ' ' +
          Trace.n1(at[1] - q.y * px) +
          ') scale(' +
          (flip ? '-' : '') +
          k +
          ' ' +
          k +
          ') rotate(' +
          (flip ? -q.r : q.r) +
          ')">' +
          (float ? '<g>' + float(i) : '') +
          FLAT[q.kind](q.c, mixed(q.c, '#1b2036', 0.62)) +
          (float ? '</g>' : '') +
          '</g>'
        );
      })
      .join('');
  /** The box round every mark. */
  const box4 = (items, at, px) =>
    items.reduce(
      (b, q) => {
        const x = at[0] + q.x * px,
          y = at[1] - q.y * px,
          r = size(q) * px;
        return [
          Math.min(b[0], x - r),
          Math.min(b[1], y - r),
          Math.max(b[2], x + r),
          Math.max(b[3], y + r),
        ];
      },
      [1e9, 1e9, -1e9, -1e9]
    );
  /** How far a mark reaches from its middle. */
  const size = (q) =>
    (({ bulb: 1.9, question: 1.25, bang: 1.25, notes: 1.35, dot: 0.3, chip: 0.4, curl: 0.5 })[
      q.kind
    ] || 0.85) * q.s;
  return { list, draw, size, box: box4, COLOURS, SETS };
})();

// ── movement ─────────────────────────────────────────────────────────────────
// Every loop starts and ends on the still picture. Only transforms move, so an export frame is as sharp as a still.
const Motion = (() => {
  const n = (v) => +v.toFixed(2);
  const EASE = '.45 0 .55 1';
  // How far into the loop the still picture is, in seconds.
  let from = 0;
  /** One movement: values as [time, ...numbers]. */
  const run = (type, dur, keys) =>
    '<animateTransform attributeName="transform" type="' +
    type +
    '" dur="' +
    n(dur) +
    's" ' +
    (from ? 'begin="-' + n(from) + 's" ' : '') +
    'repeatCount="indefinite" calcMode="spline" keyTimes="' +
    keys.map((k) => +k[0].toFixed(4)).join(';') +
    '" keySplines="' +
    keys
      .slice(1)
      .map(() => EASE)
      .join(';') +
    '" values="' +
    keys.map((k) => k.slice(1).map(n).join(' ')).join(';') +
    '"' +
    '/>';
  const about = (p, list) => list.map(([t, a]) => [t, a, p[0], p[1]]);
  /** `n` beats of a pattern over one loop, padded so it always closes. */
  const beats = (count, wave) => {
    const out = [[0, 0]];
    for (let i = 0; i < count; i++) for (const [t, v] of wave) out.push([(i + t) / count, v]);
    if (out[out.length - 1][0] < 1) out.push([1, 0]);
    return out;
  };
  const swing = (count, a, b = -a) =>
    beats(count, [
      [0.25, a],
      [0.75, b],
      [1, 0],
    ]);
  const AUTO = {
    waving: 'wave',
    cheering: 'celebrate',
    celebrating: 'celebrate',
    jumping: 'bounce',
    dancing: 'dance',
    laughing: 'laugh',
    sleeping: 'sleep',
    giggling: 'laugh',
    running: 'run',
    'high-five': 'wave',
    listening: 'nod',
    reading: 'look',
    thinking: 'look',
    selfie: 'look',
    meditating: 'sleep',
    relaxing: 'sleep',
    leaping: 'bounce',
    boxing: 'punch',
    sneaking: 'look',
    proud: 'nod',
    welcoming: 'welcome',
    shrugging: 'shake',
    megaphone: 'talk',
  };
  /** What moves for these inputs. `o` carries the loop in seconds, the energy, the still moment to show and whether this tail wags. */
  function plan(kind, pose, o) {
    const mode = kind === 'act' ? AUTO[pose] || 'alive' : kind,
      D = o.loop,
      e = o.energy,
      none = {
        mode: e > 0 ? mode : 'still',
        head: null,
        tail: null,
        arm: [null, null],
        fore: [null, null],
        blink: '',
        mouth: '',
        gaze: '',
        shadow: '',
        ears: null,
        cape: null,
        float: null,
      };
    from = o.from || 0;
    if (mode === 'still' || !(e > 0)) return none;
    const per = (s) => Math.max(1, Math.round(D / s)),
      m = { ...none };
    const T = (list) => run('translate', D, list);
    const blinkAt = [0.31, 0.78].filter((_, i) => i === 0 || D >= 3);
    m.blink = (() => {
      const k = [[0, 1, 1]];
      for (const t of blinkAt) k.push([t, 1, 1], [t + 0.07 / D, 1, 0.08], [t + 0.17 / D, 1, 1]);
      k.push([1, 1, 1]);
      return run('scale', D, k);
    })();
    m.breath = run(
      'scale',
      D,
      beats(per(3.2), [
        [0.5, 1],
        [1, 0],
      ]).map(([t, v]) => [t, 1 + 0.006 * v * e, 1 + 0.014 * v * e])
    );
    // Marks round the head bob one after the other.
    m.float = (i) =>
      T(
        beats(per(1.6 + (i % 3) * 0.5), [
          [0.5, 1],
          [1, 0],
        ]).map(([t, v]) => [t, 0, (i % 2 ? 7 : -9) * e * v])
      );
    // A mouth that talks opens and closes unevenly, so it never looks like a machine.
    const chatter = (list) => {
      const track = beats(per(0.9), list);
      m.hinge = (p, angle) => run('rotate', D, about(p, track.map(([t, v]) => [t, angle * v])));
      return run('scale', D, track.map(([t, v]) => [t, 1, 1 - v]));
    };
    m.tail = (p) => run('rotate', D, about(p, swing(per(2.4), 6 * e)));
    // An ear flicks now and then, and a cape is never quite still.
    m.ears = [
      [0, 0],
      [0.5, 0],
      [0.5 + 0.06 / D, 9 * e],
      [0.5 + 0.15 / D, -3 * e],
      [0.5 + 0.26 / D, 6 * e],
      [0.5 + 0.42 / D, 0],
      [1, 0],
    ];
    const flutter = (s, a) =>
      run(
        'skewX',
        D,
        beats(per(s), [
          [0.3, a * e],
          [0.55, a * 0.25 * e],
          [0.8, a * 0.8 * e],
          [1, 0],
        ])
      );
    m.cape = flutter(1.7, 5);
    m.head = (p) => run('rotate', D, about(p, swing(per(4), 1.8 * e)));
    if (mode === 'alive')
      m.gaze = T([
        [0, 0, 0],
        [0.42, 0, 0],
        [0.46, 7, -2],
        [0.6, 7, -2],
        [0.64, -6, 1],
        [0.74, -6, 1],
        [0.78, 0, 0],
        [1, 0, 0],
      ]);
    if (mode === 'wave') {
      m.fore[1] = (p) =>
        run(
          'rotate',
          D,
          about(
            p,
            beats(per(0.62), [
              [0.25, 15 * e],
              [0.75, -13 * e],
              [1, 0],
            ])
          )
        );
      m.head = (p) => run('rotate', D, about(p, swing(per(2.4), 3.5 * e)));
      m.tail = (p) => run('rotate', D, about(p, swing(per(1.2), 7 * e)));
    }
    if (mode === 'welcome') {
      m.arm = [
        (p) =>
          run(
            'rotate',
            D,
            about(
              p,
              beats(per(2), [
                [0.5, 9 * e],
                [1, 0],
              ])
            )
          ),
        (p) =>
          run(
            'rotate',
            D,
            about(
              p,
              beats(per(2), [
                [0.5, -9 * e],
                [1, 0],
              ])
            )
          ),
      ];
      m.head = (p) => run('rotate', D, about(p, swing(per(2.4), 3 * e)));
    }
    if (mode === 'nod')
      m.headMove = T(
        beats(per(0.95), [
          [0.45, 1],
          [1, 0],
        ]).map(([t, v]) => [t, 0, 13 * e * v])
      );
    if (mode === 'shake') {
      m.head = (p) => run('rotate', D, about(p, swing(per(1.1), 4 * e)));
      m.headMove = T(swing(per(1.1), 9 * e).map(([t, v]) => [t, v, 0]));
    }
    if (mode === 'talk') {
      m.talk = 1;
      m.mouth = chatter([
        [0.16, 0.68],
        [0.34, 0.1],
        [0.5, 0.74],
        [0.68, 0],
        [0.84, 0.55],
        [1, 0],
      ]);
      m.head = (p) => run('rotate', D, about(p, swing(per(1.6), 3 * e)));
      m.headMove = T(
        beats(per(0.8), [
          [0.5, 1],
          [1, 0],
        ]).map(([t, v]) => [t, 0, 5 * e * v])
      );
    }
    if (mode === 'laugh') {
      m.lift = T(
        beats(per(0.42), [
          [0.4, 1],
          [1, 0],
        ]).map(([t, v]) => [t, 0, -9 * e * v])
      );
      m.head = (p) => run('rotate', D, about(p, swing(per(1.3), 4 * e)));
      m.talk = 1;
      m.mouth = chatter([
        [0.25, 0.3],
        [0.5, 0],
        [0.75, 0.3],
        [1, 0],
      ]);
    }
    if (mode === 'look') {
      m.gaze = T([
        [0, 0, 0],
        [0.14, 0, 0],
        [0.19, -13 * e, 0],
        [0.42, -13 * e, 0],
        [0.48, 13 * e, 0],
        [0.74, 13 * e, 0],
        [0.8, 0, 0],
        [1, 0, 0],
      ]);
      m.head = (p) =>
        run(
          'rotate',
          D,
          about(p, [
            [0, 0],
            [0.16, 0],
            [0.24, -4.5 * e],
            [0.44, -4.5 * e],
            [0.54, 4.5 * e],
            [0.76, 4.5 * e],
            [0.86, 0],
            [1, 0],
          ])
        );
    }
    if (mode === 'bounce' || mode === 'celebrate' || mode === 'run') {
      const c = per(mode === 'run' ? 0.52 : mode === 'bounce' ? 0.92 : 0.78),
        up = (mode === 'run' ? 17 : mode === 'bounce' ? 54 : 34) * e;
      // Squash before the hop, stretch on the way up, squash on landing.
      m.lift = T(
        beats(c, [
          [0.16, 0],
          [0.5, -1],
          [0.84, 0],
          [1, 0],
        ]).map(([t, v]) => [t, 0, up * v])
      );
      m.breath = run('scale', D, [
        [0, 1, 1],
        ...beats(c, [
          [0.1, 1],
          [0.24, -1],
          [0.5, -0.25],
          [0.78, -0.7],
          [0.9, 1],
          [1, 0],
        ])
          .slice(1)
          .map(([t, v]) => [t, 1 + 0.045 * v * Math.min(1.4, e), 1 - 0.055 * v * Math.min(1.4, e)]),
      ]);
      m.shadow = run('scale', D, [
        [0, 1, 1],
        ...beats(c, [
          [0.16, 0],
          [0.5, 1],
          [0.84, 0],
          [1, 0],
        ])
          .slice(1)
          .map(([t, v]) => [t, 1 - 0.3 * v, 1 - 0.3 * v]),
      ]);
      m.tail = (p) =>
        run(
          'rotate',
          D,
          about(
            p,
            beats(c, [
              [0.3, 5 * e],
              [0.62, -8 * e],
              [1, 0],
            ])
          )
        );
      m.ears = beats(c, [
        [0.3, 5 * e],
        [0.62, -7 * e],
        [1, 0],
      ]);
      m.cape = flutter(0.8, 9);
      if (mode === 'celebrate')
        m.arm = [
          (p) => run('rotate', D, about(p, swing(c, 6 * e))),
          (p) => run('rotate', D, about(p, swing(c, -6 * e))),
        ];
      if (mode === 'run') {
        m.arm = [
          (p) => run('rotate', D, about(p, swing(per(1.04), 13 * e))),
          (p) => run('rotate', D, about(p, swing(per(1.04), -13 * e))),
        ];
        m.leg = [
          (p) => run('rotate', D, about(p, swing(per(1.04), -12 * e))),
          (p) => run('rotate', D, about(p, swing(per(1.04), 12 * e))),
        ];
      }
    }
    if (mode === 'dance') {
      const c = per(1.1);
      m.lift = T(swing(c, 14 * e).map(([t, v]) => [t, v, -Math.abs(v) * 0.5]));
      m.sway = swing(c, 4.5 * e);
      m.head = (p) => run('rotate', D, about(p, swing(c, -7 * e)));
      m.arm = [
        (p) => run('rotate', D, about(p, swing(c, 6 * e))),
        (p) => run('rotate', D, about(p, swing(c, 10 * e))),
      ];
      m.tail = (p) => run('rotate', D, about(p, swing(c, 9 * e)));
      m.ears = swing(c, 6 * e);
    }
    if (mode === 'punch') {
      // Wind up, snap out, settle: the whole body leans in behind the glove.
      const c = per(1.1);
      m.arm = [
        (p) =>
          run(
            'rotate',
            D,
            about(
              p,
              beats(c, [
                [0.2, -7 * e],
                [0.32, 9 * e],
                [0.6, 0],
                [1, 0],
              ])
            )
          ),
        (p) =>
          run(
            'rotate',
            D,
            about(
              p,
              beats(c, [
                [0.2, 30 * e],
                [0.32, -15 * e],
                [0.44, -11 * e],
                [0.72, 0],
                [1, 0],
              ])
            )
          ),
      ];
      m.lift = T(
        beats(c, [
          [0.2, -1],
          [0.32, 1.7],
          [0.44, 1.4],
          [0.72, 0],
          [1, 0],
        ]).map(([t, v]) => [t, 11 * e * v, 0])
      );
      m.head = (p) => run('rotate', D, about(p, swing(per(0.9), 2.5 * e)));
    }
    if (o.wag && mode !== 'run') {
      // A dog says it with its tail: twice to a hop or a dance step, and quicker the happier it is.
      const step =
        { bounce: 0.46, celebrate: 0.39, dance: 0.55, wave: 0.44, welcome: 0.44, laugh: 0.42 }[
          mode
        ] || 0.66;
      m.tail = (p) =>
        run('rotate', D, about(p, swing(per(step), (step < 0.6 ? 11 : 7) * Math.min(1.5, e))));
    }
    if (mode === 'sleep') {
      m.breath = run(
        'scale',
        D,
        beats(per(3.6), [
          [0.5, 1],
          [1, 0],
        ]).map(([t, v]) => [t, 1 + 0.012 * v * e, 1 + 0.026 * v * e])
      );
      m.headMove = T(
        beats(per(3.6), [
          [0.5, 1],
          [1, 0],
        ]).map(([t, v]) => [t, 0, -6 * e * v])
      );
      m.head = null;
      m.blink = '';
      m.ears = null;
      m.cape = null;
      m.tail = (p) => run('rotate', D, about(p, swing(per(3.6), 3 * e)));
    }
    return m;
  }
  return { plan, run, about, swing, beats, AUTO };
})();

// ── drawing an animal flat ───────────────────────────────────────────────────
const Draw = (() => {
  const { frame, at, dir, into } = Sculpt,
    { P, L, see, group, solid, dist2, boxOf, S } = Flat,
    n1 = Trace.n1;
  const g = (t, art, more = '') => '<g transform="' + t + '"' + more + '>' + art + '</g>';
  const ell = (x, y, rx, ry, c, more = '') =>
    '<ellipse cx="' +
    n1(x) +
    '" cy="' +
    n1(y) +
    '" rx="' +
    n1(rx) +
    '" ry="' +
    n1(ry) +
    '" fill="' +
    c +
    '"' +
    more +
    '/>';
  const joint = (id, p, art, name) =>
    '<g' +
    (name ? ' id="' + name + '"' : '') +
    ' data-pose-joint="' +
    id +
    ' ' +
    n1(p[0]) +
    ' ' +
    n1(p[1]) +
    '">' +
    art +
    '</g>';
  /** A part with a name of its own, which is what a drawing program lists as the name of the layer. */
  const layer = (name, tag, art) => (art ? '<g id="' + name + tag + '">' + art + '</g>' : '');
  const SIDE = ['left', 'right'];
  const HEART = 'M0 22C-48-7-14-37 0-16C14-37 48-7 0 22Z',
    STAR = 'M0-30Q4-4 26 0Q4 3 0 30Q-4 4-26 0Q-4-4 0-30Z';

  // ── eyes ───────────────────────────────────────────────────────────────────
  /** The upper edge of an oval, `w` thick in the middle and nothing at the ends. */
  function crescent(R, H, w) {
    const A = 0.1,
      x = R * Math.cos(A),
      y = -H * Math.sin(A),
      s = Math.sqrt(1 - (x / (R * 1.004)) ** 2),
      ry = (H + w + y) / (1 - s);
    return (
      'M' +
      n1(-x) +
      ' ' +
      n1(y) +
      'A' +
      n1(R * 1.004) +
      ' ' +
      n1(ry) +
      ' 0 0 1 ' +
      n1(x) +
      ' ' +
      n1(y) +
      'A' +
      n1(R) +
      ' ' +
      n1(H) +
      ' 0 0 0 ' +
      n1(-x) +
      ' ' +
      n1(y) +
      'Z'
    );
  }
  function eyeArt(sp, st, i, c, tag, m, veiled) {
    const e = sp.eye,
      mood = st.mood,
      R = e.r * S * (mood.wide || 1),
      H = R * (e.cat ? 1.02 : 1.08),
      d = i ? 1 : -1,
      kind = pick(mood.eye, i, 'open'),
      special = kind === 'heart' || kind === 'star',
      [lift, bt] = browOf(mood.brow, i),
      f = (v) => n1(v * R);
    // A brow is a tapered stroke with weight at its inner end.
    const by = -(sp.brow + lift * 0.62) * S * 0.98 - 3,
      a = (-bt * d * Math.PI) / 180,
      // Without fur, ears or a nose, brows have more to say.
      big = sp.tako ? 1.4 : 1.1,
      w = S * 0.33 * big,
      turnB = (x, y) => [x * Math.cos(a) - y * Math.sin(a), by + x * Math.sin(a) + y * Math.cos(a)],
      at2 = (x, y) => turnB(x, y).map(n1).join(' '),
      brow = P(
        c.brow,
        'M' +
          at2(-w, 4) +
          'Q' +
          at2(-w * 0.12, -14 * big) +
          ' ' +
          at2(w, 4) +
          'Q' +
          at2(0, 0.5) +
          ' ' +
          at2(-w, 4) +
          'Z',
        ' stroke="' + c.brow + '" stroke-width="3.4" stroke-linejoin="round"'
      );
    const lash = (dd, k = 1) => L(c.lash, 8.5 * k, dd),
      // A shut lid is a bow: full in the middle and fine at both ends.
      bow = (y, dip) =>
        P(
          c.lash,
          'M' +
            f(-0.8) +
            ' ' +
            f(y) +
            'Q0 ' +
            f(dip - 0.12) +
            ' ' +
            f(0.8) +
            ' ' +
            f(y) +
            'Q0 ' +
            f(dip + 0.24) +
            ' ' +
            f(-0.8) +
            ' ' +
            f(y) +
            'Z',
          ' stroke="' + c.lash + '" stroke-width="3.2" stroke-linejoin="round"'
        );
    // A closed eye behind a hand leaves nothing to see, not even the end of its line.
    if (veiled && (['arc', 'shut', 'squeeze'].includes(kind) || st.blink >= 1)) return brow;
    if (kind === 'arc' || st.blink >= 1) return brow + bow(0.26, -0.86);
    if (kind === 'shut') return brow + bow(-0.12, 0.66);
    if (kind === 'squeeze')
      return (
        brow +
        lash(
          'M' +
            f(d * 0.66) +
            ' ' +
            f(-0.46) +
            'L' +
            f(-d * 0.52) +
            ' ' +
            f(0.02) +
            'L' +
            f(d * 0.66) +
            ' ' +
            f(0.46)
        )
      );
    const up = Math.max(pick(mood.up, i, 0), st.blink),
      low = pick(mood.low, i, 0) * (1 - st.blink * 0.5),
      tilt = -pick(mood.tilt, i, 0) * d;
    const id = 'fauna-eye-' + (i ? 'r' : 'l') + tag;
    const [gx, gy] = st.gaze,
      reach = e.cat ? 0.34 : 0.3,
      k = (mood.iris || 1) * (e.big || 0.76),
      ex = gx * R * reach,
      ey = gy * H * reach * 0.92;
    let ball;
    if (kind === 'heart')
      ball = g(
        'scale(' + n1((R / 39) * 11) / 10 + ')',
        P('#d94768', HEART) + ell(-9, -12, 5, 4, '#ffb3c2')
      );
    else if (kind === 'star')
      ball = g(
        'scale(' + n1((R / 39) * 11) / 10 + ')',
        P('#f0a02c', STAR) + P('#ffd98a', 'M0-17Q2-3 14 0Q2-1 0 6Q-2-1-14 0Q-2-3 0-17Z')
      );
    else if (e.cat)
      ball =
        ell(0, 0, R * 0.36 * (mood.slit || 1), R * 0.72, '#14162a') +
        ell(-R * 0.26, -R * 0.34, R * 0.2, R * 0.22, WHITE) +
        ell(R * 0.24, R * 0.3, R * 0.09, R * 0.09, WHITE);
    else
      ball =
        ell(0, 0, R * k, R * k * 1.02, INK) +
        P(
          e.iris,
          'M' +
            f(-k * 0.76) +
            ' ' +
            f(k * 0.3) +
            'A' +
            f(k * 0.82) +
            ' ' +
            f(k * 0.84) +
            ' 0 0 0 ' +
            f(k * 0.76) +
            ' ' +
            f(k * 0.3) +
            'Q0 ' +
            f(k * 0.66) +
            ' ' +
            f(-k * 0.76) +
            ' ' +
            f(k * 0.3) +
            'Z'
        ) +
        ell(-R * 0.25, -R * 0.29, R * 0.22, R * 0.22, WHITE) +
        ell(R * 0.25, R * 0.23, R * 0.095, R * 0.095, WHITE);
    const iris = g(
      'translate(' + n1(ex) + ' ' + n1(ey) + ')',
      '<g>' + m.gaze + '<g data-pose-pupil="">' + ball + '</g></g>'
    );
    const white = e.cat ? e.iris : WHITE,
      tone = e.cat ? '#9cb63c' : '#d9dfe8';
    // Lids close the opening itself, so whatever marks the face has stay whole around the eye.
    const t = Math.tan((tilt * Math.PI) / 180) * R,
      yu = -H + up * 2 * H,
      yl = H - low * 2 * H,
      arch = H * 0.5 * (1 - up * 1.1),
      X = R * 1.25,
      oval = {
        at: (x, y) => {
          const k0 = Math.hypot(x / R, y / H),
            k1 = Math.hypot(x / (R * R), y / (H * H));
          return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -R;
        },
      },
      curveU = (x) => {
        const u = x / X;
        return yu + t * u - arch * 0.25 * (1 - u * u);
      },
      // A cheek is round: it stands highest under the middle of the eye.
      curveL = (x) => {
        const u = x / R;
        return yl + H * (0.05 - 0.2 * (1 - u * u));
      },
      // Corners where a lid meets the rim are rounded off, or white points would be left there.
      soft = (p, q, n) => {
        const h = Math.max(0, n - Math.abs(p - q)) / n;
        return Math.max(p, q) + h * h * n * 0.25;
      };
    const hole =
      up > 0.02 || low > 0.02
        ? Trace.shape(
            (x, y) => {
              const p = up > 0.02 ? soft(oval.at(x, y), (curveU(x) - y) * 0.95, 9) : oval.at(x, y);
              return low > 0.02 ? soft(p, (y - curveL(x)) * 0.9, 12) : p;
            },
            { x0: -R - 6, y0: -H - 6, x1: R + 6, y1: H + 6 },
            { cell: 4 }
          )
        : 'M' +
          n1(-R) +
          ' 0A' +
          n1(R) +
          ' ' +
          n1(H) +
          ' 0 1 1 ' +
          n1(R) +
          ' 0A' +
          n1(R) +
          ' ' +
          n1(H) +
          ' 0 1 1 ' +
          n1(-R) +
          ' 0Z';
    /** Where a lid runs across the eye, from rim to rim. An upper lid that stands higher than the eye keeps to the rim, and turns onto it softly. */
    const along = (curve, way) => {
      const on = [];
      for (let i = 0; i <= 32; i++) {
        const x = (-1 + i / 16) * R * 0.995,
          rim = H * Math.sqrt(Math.max(0, 1 - (x / R) ** 2)),
          y = curve(x);
        if (y > rim || (y < -rim && (way > 0 || Math.abs(x) > R * 0.86))) continue;
        on.push([x, way < 0 ? soft(-rim, y, 14) : y]);
      }
      return on;
    };
    /** The edge of a lid: thickest in the middle and nothing just past the corners of the eye. */
    const edge = (curve, w, way, ink) => {
      const on = along(curve, way);
      if (on.length < 5) return '';
      const over = ([x, y], [u, v]) => {
          const l = Math.hypot(x - u, y - v) || 1;
          return [x + ((x - u) / l) * 4, y + ((y - v) / l) * 4];
        },
        all = [over(on[0], on[1]), ...on, over(on[on.length - 1], on[on.length - 2])],
        n = all.length - 1,
        th = (i) => Math.max(0, Math.sin((Math.PI * i) / n)) ** 0.55;
      return P(
        ink,
        'M' +
          all.map(([x, y], i) => n1(x) + ' ' + n1(y + way * w * th(i))).join('L') +
          'L' +
          all
            .map(([x, y], i) => n1(x) + ' ' + n1(y - way * 2.2 * th(i)))
            .reverse()
            .join('L') +
          'Z'
      );
    };
    const inner =
      ell(0, 0, R + 1, H + 1, white) +
      P(
        tone,
        'M' +
          n1(-R * 1.1) +
          ' ' +
          n1(up > 0.02 ? yu + 9 : -H * 0.2) +
          'Q0 ' +
          n1(up > 0.02 ? yu + 4 : -H * 0.98) +
          ' ' +
          n1(R * 1.1) +
          ' ' +
          n1(up > 0.02 ? yu + 9 : -H * 0.2) +
          'V' +
          n1(-H * 1.3) +
          'H' +
          n1(-R * 1.1) +
          'Z'
      ) +
      iris;
    return (
      brow +
      '<g>' +
      m.blink +
      '<g data-pose-gaze="eyeX eyeY ' +
      n1((st.flip ? -1 : 1) * R * reach) +
      ' ' +
      n1(H * reach * 0.92) +
      '">' +
      // The lid is a little lighter than what is round the eye, so it reads as a lid and not as a bite out of the eye.
      (up > 0.12 && !special
        ? P(
            c.lid,
            'M' +
              n1(-R - 1.5) +
              ' 0A' +
              n1(R + 1.5) +
              ' ' +
              n1(H + 1.5) +
              ' 0 0 1 ' +
              n1(R + 1.5) +
              ' 0L' +
              along(curveU, -1)
                .reverse()
                .map((q) => q.map(n1).join(' '))
                .join('L') +
              'Z'
          )
        : '') +
      (e.cat ? L(c.line, 7, hole) : '') +
      '<clipPath id="' +
      id +
      '"><path d="' +
      hole +
      '"/></clipPath><g clip-path="url(#' +
      id +
      ')">' +
      inner +
      '</g>' +
      // Wide open, the lash is a crescent on the rim that thins out at both sides.
      (up > 0.02 ? edge(curveU, 9.5, -1, c.line) : P(c.line, crescent(R, H, 6.5))) +
      (low > 0.02 ? edge(curveL, 3.6, 1, Things.mixed(c.line, c.lid, 0.35)) : '') +
      '</g></g>'
    );
  }

  // ── nose and mouth ─────────────────────────────────────────────────────────
  function noseArt(sp) {
    const n = sp.nose,
      w = n.w * S,
      h = n.h * S;
    if (n.kind === 'koala')
      return (
        P(
          n.c,
          Trace.through([
            [0, -h],
            [w * 0.72, -h * 0.66],
            [w * 0.98, h * 0.18],
            [w * 0.66, h * 0.86],
            [0, h],
            [-w * 0.66, h * 0.86],
            [-w * 0.98, h * 0.18],
            [-w * 0.72, -h * 0.66],
          ])
        ) +
        P(
          '#4d5165',
          Trace.through([
            [-w * 0.66, -h * 0.1],
            [-w * 0.44, -h * 0.66],
            [w * 0.1, -h * 0.82],
            [w * 0.36, -h * 0.6],
            [-w * 0.12, -h * 0.5],
          ])
        ) +
        ell(-w * 0.42, h * 0.7, 6, 4, '#0c0e18') +
        ell(w * 0.42, h * 0.7, 6, 4, '#0c0e18')
      );
    if (n.kind === 'cat')
      return (
        P(
          n.c,
          Trace.through([
            [-w, -h * 0.55],
            [0, -h * 0.75],
            [w, -h * 0.55],
            [w * 0.42, h * 0.4],
            [0, h * 0.8],
            [-w * 0.42, h * 0.4],
          ])
        ) + ell(-w * 0.34, -h * 0.35, w * 0.3, h * 0.18, '#ffc2cb')
      );
    return (
      P(
        n.c,
        Trace.through([
          [-w, -h * 0.5],
          [-w * 0.45, -h],
          [w * 0.45, -h],
          [w, -h * 0.5],
          [w * 0.62, h * 0.42],
          [0, h],
          [-w * 0.62, h * 0.42],
        ])
      ) + ell(-w * 0.26, -h * 0.56, w * 0.38, h * 0.2, n.lit || '#7a7188')
    );
  }
  // Mouths, 62 px wide at their natural size. `open` holds a mouth to look into, `line` a lip.
  const MOUTH = {
    smile: { line: 'M-29-5Q0 24 29-5' },
    calm: { line: 'M-19-1Q0 14 19-1' },
    beam: { line: 'M-35-10Q0 36 35-10' },
    smirk: { line: 'M-26 2Q4 20 29-10' },
    quirk: { line: 'M-19 5Q8 14 27-8' },
    firm: { line: 'M-25 6Q-4 1 14 3Q24 4 28-5' },
    skew: { line: 'M-25 11Q-2 9 25-3' },
    sheepish: { line: 'M-27 0Q-17 13-3 6Q11-1 17 2Q25 6 30-8' },
    flat: { line: 'M-23 5Q0 4 23 6' },
    tip: { line: 'M-22 2Q2 12 24 1', tip: 9 },
    tiny: { line: 'M-13 2Q0 12 13 2' },
    frown: { line: 'M-20 11Q0-9 20 11' },
    scowl: { line: 'M-26 10Q0-18 26 10' },
    wobble: { line: 'M-26 8Q-18-4-9 5T9 5T26 4' },
    grin: {
      open: 'M-33-8Q0 6 33-8Q32 29 0 31Q-32 29-33-8Z',
      tongue: [0, 28, 20, 13],
      teeth: 'M-27-4Q0 7 27-4L24 4Q0 14-24 4Z',
    },
    dreamy: { open: 'M-25-5Q0 6 25-5Q23 20 0 21Q-23 20-25-5Z', tongue: [0, 21, 15, 10] },
    laugh: {
      open: 'M-38-12Q0 2 38-12Q40 41 0 44Q-40 41-38-12Z',
      tongue: [0, 38, 25, 18],
      teeth: 'M-32-7Q0 5 32-7L30 4Q0 16-30 4Z',
    },
    roar: {
      open: 'M-43-15Q0 2 43-15Q47 51 0 54Q-47 51-43-15Z',
      tongue: [0, 47, 29, 22],
      teeth: 'M-37-10Q0 4 37-10L34 4Q0 17-34 4Z',
    },
    wow: {
      open: 'M-32-11Q0 1 32-11Q41 20 25 39Q14 50 0 50Q-14 50-25 39Q-41 20-32-11Z',
      tongue: [0, 45, 23, 16],
      teeth: 'M-27-7Q0 4 27-7L27 3Q0 13-27 3Z',
    },
    o: { open: 'M0-13C15-13 17 24 0 25C-17 24-15-13 0-13Z' },
    slack: { open: 'M-15 1Q0-5 15 1Q12 15 0 15Q-12 15-15 1Z' },
    gasp: { open: 'M0-15C28-15 27 39 0 41C-27 39-28-15 0-15Z', tongue: [0, 38, 17, 12] },
    yawn: {
      open: 'M0-19C22-19 33-4 35 20C37 48 22 64 0 64C-22 64-37 48-35 20C-33-4-22-19 0-19Z',
      tongue: [0, 57, 25, 19],
    },
    tongue: { line: 'M-30-6Q0 20 30-6', out: 1 },
  };
  // A cat smiles in two curves that meet under the nose. `top` is where the line from the nose ends.
  const CAT = {
    smile: { line: 'M-29-9Q-15 13 0-4Q15 13 29-9', top: -4 },
    calm: { line: 'M-20-6Q-10 8 0-4Q10 8 20-6', top: -4 },
    beam: { line: 'M-35-14Q-18 20 0-3Q18 20 35-14', top: -3 },
    smirk: { line: 'M-25-3Q-13 10 0-4Q15 14 31-13', top: -4 },
    quirk: { line: 'M-19 0Q-10 8 0-3Q15 14 29-10', top: -3 },
    tip: { line: 'M-22-5Q-11 9 0-3Q11 9 22-5', top: -3, tip: 11 },
    tiny: { line: 'M-15-4Q-7 6 0-3Q7 6 15-4', top: -3 },
    tongue: { line: 'M-29-9Q-15 13 0-4Q15 13 29-9', out: 1, top: -4 },
  };
  /** How far an open mouth reaches, in its own pixels: 0 for its half width, 1 for its depth. */
  const reach = (M, way) =>
    Math.max(...(M.open.match(/-?\d+/g) || []).map(Number).filter((v, i) => i % 2 === way));
  /**
   * The head as this face and this turn shape it. The chin drops with an open mouth, so there is always fur below the lip,
   * and a snout swings further out than the rest of a turned head, or a long face would slide about like a mask.
   */
  function headOf(sp, J, st) {
    const M = st.hush || sp.bill ? {} : said(sp, st),
      [, jy, jz, ja, jb, jc] = sp.skull[sp.skull.length - 1],
      far = Math.abs(J.head[6]) * (sp.snout || 0),
      w = sp.mouth.w / 33,
      drop = M.open ? Math.max(0, jy - jb + 0.36 - (sp.mouth.y - reach(M, 1) * w)) : 0,
      facial =
        drop > 0.02
          ? [
              ...sp.skull,
              [
                0,
                jy - drop,
                jz - 0.1 * jc,
                Math.max(Math.min(ja, 1.6) * 0.92, reach(M, 0) * w + 0.32),
                jb,
                jc * 0.9,
              ],
            ]
          : sp.skull,
      skull = far
        ? facial.map((e) =>
            e[2] > 1.2 ? [e[0], e[1], e[2] + (far * Math.min(jz, e[2])) / jz, ...e.slice(3)] : e
          )
        : facial;
    return { ...sp, skull, facial, far, muzzle: jy, drop, chin: jy - jb, gape: ja };
  }
  /** The mouth of this moment. Someone who talks with a closed mouth opens it to do so. */
  const said = (sp, st) => {
    const M = mouthOf(sp, st.mouth);
    return M.line && st.motion.talk
      ? MOUTH[/smi|smirk|beam|calm|quirk|tongue|firm|sheep/.test(st.mouth) ? 'grin' : 'o']
      : M;
  };
  const mouthOf = (sp, name) => (sp.mouth.cat && CAT[name]) || MOUTH[name] || MOUTH.smile;
  function mouthArt(sp, st, c, m) {
    if (st.hush) return ''; // out of sight behind an edge
    const M = said(sp, st),
      k = (sp.mouth.w * S) / 33,
      s = (d) => g('scale(' + k.toFixed(3) + ')', d);
    let art = '';
    if (M.open) {
      const id = 'fauna-mouth' + st.tag;
      art =
        '<clipPath id="' +
        id +
        '"><path d="' +
        M.open +
        '"/></clipPath>' +
        P('#4a1a2c', M.open) +
        '<g clip-path="url(#' +
        id +
        ')">' +
        (M.tongue
          ? ell(...M.tongue, '#ef7f86') +
            ell(M.tongue[0], M.tongue[1] - 1, M.tongue[2] * 0.12, M.tongue[3] * 0.7, '#cf5a66')
          : '') +
        (M.teeth ? P(WHITE, M.teeth) : '') +
        '</g>' +
        L(c.rim, 5.4 / k, M.open);
    } else
      art =
        (M.out
          ? P('#ef7f86', 'M-14 4Q0 9 16 3Q20 34 2 36Q-16 34-14 4Z') + L('#cf5a66', 3 / k, 'M1 9V23')
          : '') +
        (M.tip
          ? g(
              'translate(' + M.tip + ' 0)',
              P('#ef7f86', 'M-11 4Q1 7 12 0Q16 21 3 24Q-11 24-11 4Z') +
                L('#cf5a66', 2.8 / k, 'M2 8V15')
            )
          : '') +
        L(c.lip, 7 / k, M.line);
    // The line under the nose ends on the lip, wherever that is, and there is none where the two nearly touch.
    const mid = Clay.flatten(M.open || M.line, 8).filter(
        ([x], i, all) => Math.abs(x) < 1 + Math.min(...all.map((q) => Math.abs(q[0])))
      ),
      lip = M.top ?? Math.min(...mid.map((q) => q[1])),
      from = (-(sp.nose.y - sp.mouth.y - sp.nose.h * (sp.mouth.cat ? 0.6 : 0.8)) * S) / k,
      stem =
        sp.nose.kind === 'koala' || sp.nose.kind === 'none' || lip - from < 5
          ? ''
          : L(c.lip, 5.5 / k, 'M0 ' + n1(from) + 'V' + n1(lip));
    return s(stem + '<g>' + m.mouth + art + '</g>');
  }

  // ── the whole animal ───────────────────────────────────────────────────────
  const clampT = (v) => Math.max(0, Math.min(1, v));
  const shadeOf = (hex, k) => Things.mixed(hex, '#10142a', 1 - k);
  function colours(sp, key, dark) {
    const base = {
      fur: sp.fur,
      dark: dark && sp.rim ? sp.rim : sp.edge || sp.dark,
      shade: sp.shade,
      light: sp.light,
    };
    // Lines on a paw nearly as dark as the ink are drawn lighter instead, or no finger could be counted.
    if (key === 'paw')
      return sp.paw
        ? {
            ...base,
            fur: sp.paw,
            shade: shadeOf(sp.paw, 0.8),
            light: sp.fur,
            line:
              Things.bright(sp.paw) < 0.27
                ? Things.mixed(sp.paw, sp.fur, 0.6)
                : shadeOf(sp.dark, 0.72),
          }
        : { ...base, line: base.dark };
    if (key === 'ear' && sp.earFur)
      return { ...base, fur: sp.earFur, shade: shadeOf(sp.earFur, 0.86) };
    if (key === 'ear' && sp.ears.rim)
      return { ...base, fur: sp.ears.rim, shade: shadeOf(sp.ears.rim, 0.86) };
    return base;
  }
  /** Tako is the colour of the design system; every other tone is worked out from that one. */
  function inBrand(sp, brand) {
    const lum = Things.bright(brand),
      m = Things.mixed,
      low = lum < 0.28;
    const dark = m(brand, '#070b12', low ? 0.55 : 0.46);
    return {
      ...sp,
      fur: brand,
      shade: m(brand, '#070b12', low ? 0.32 : 0.16),
      dark,
      line: dark,
      light: m(brand, '#ffffff', low ? 0.3 : 0.42),
      pad: m(brand, '#ffffff', low ? 0.48 : 0.6),
      rim: low ? m(brand, '#ffffff', 0.4) : null,
      edge: low ? m(brand, '#ffffff', 0.26) : dark,
      pale: low ? m(brand, '#ffffff', 0.62) : null,
      lip: low ? '#fff3e4' : INK,
      lid: brand,
    };
  }
  /**
   * The fingers and the thumb over a hand that is already drawn as the end of its arm. Each has an outline that fades out
   * towards its root, so the lines start at the notch between two fingers. What the palm hides is left out.
   */
  function digits(parts, C, line, always) {
    const [palm, ...list] = parts,
      deep = palm.t === 'E' ? see(palm.f.slice(9))[2] : 0,
      way = (s) => {
        const b = dist2({ ...s, p: s.p.slice(-3) }).beads;
        return b.reduce((a, q) => a + q[4], 0) / b.length;
      };
    const light = line !== C.dark,
      seen = list
        .filter((s) => !s.hid)
        .map((s) => ({ s, z: way(s) }))
        .map((q) =>
          always || q.z > deep - 0.02 || !q.s.ridge ? q : { s: { ...q.s, p: q.s.ridge }, z: q.z }
        )
        .sort((a, b) => a.z - b.z),
      // A light line belongs between two fingers only. The outside of a dark hand keeps the ink of the animal, in one piece.
      all =
        light && always
          ? group(
              seen.map(({ s }) => ({ ...s, root: 1 })),
              0
            )
          : null;
    return (
      (all
        ? P(
            C.dark,
            Trace.shape((x, y) => all.at(x, y - 0.9, 4.6), boxOf(all.box, 10))
          )
        : '') +
      seen
        .map(({ s }) => {
          const q = group([{ ...s, root: 1 }], 0),
            box = boxOf(q.box, 10),
            rest = light
              ? group(
                  parts.filter((o) => o !== s && o.p !== s.p),
                  0
                )
              : null,
            ink = (w, on) =>
              P(
                line,
                Trace.shape(
                  (x, y) => {
                    const d = q.at(x, y - 0.9, w);
                    return on && d < 3 ? Math.max(d, on.at(x, y) + 1) : d;
                  },
                  box,
                  { least: 40 }
                )
              );
          // Specks are left out.
          return (
            (rest ? ink(3.3, rest) : ink(always ? 4.4 : 3.5)) +
            P(
              C.shade,
              Trace.shape((x, y) => q.at(x, y), box)
            ) +
            P(
              C.fur,
              Trace.shape(
                (x, y) => Math.max(q.at(x, y, -0.3, 'skin'), q.at(x + 2.4, y + 4.6, 0, true)),
                box
              )
            )
          );
        })
        .join('')
    );
  }
  const poly = (list) => 'M' + list.map((q) => n1(q[0]) + ' ' + n1(q[1])).join('L');

  function figure(J, st, dark, c) {
    J = { ...J, sp: headOf(J.sp, J, st), st };
    const { sp } = J,
      F = Figure.build(J, st.prop !== 'none' ? st.prop : ''),
      C = colours(sp, 'fur', dark),
      PAW = colours(sp, 'paw', dark),
      TIP = sp.primary ? colours({ ...sp, paw: sp.primary }, 'paw', dark) : PAW,
      // An animal that hops moves both hind legs together.
      m =
        J.P.hop && st.motion.leg
          ? { ...st.motion, leg: [st.motion.leg[0], st.motion.leg[0]], arm: [null, null] }
          : st.motion,
      face = Flat.faceOf(sp, J),
      all = [];
    const keep = (q) => (all.push(q.box), q),
      toCam = (v) => Flat.facing(v),
      depth = (p) => see(p)[2];
    const moved = (anim, art) => (anim ? '<g>' + anim + art + '</g>' : art);
    const cc = {
      line: Things.mixed(C.dark === sp.rim ? sp.dark : sp.line, INK, 0.5),
      lid: sp.eye.lid
        ? Things.mixed(sp.eye.lid, '#ffffff', 0.1)
        : Things.mixed(sp.fur, sp.light, 0.3),
      brow: sp.pale || sp.dark,
      lash: sp.pale || C.dark,
      rim: sp.lip || (sp.pale && sp.mouth.cat ? Things.mixed(sp.pale, sp.fur, 0.45) : INK),
      lip: sp.lip || (sp.pale && sp.mouth.cat ? sp.pale : INK),
    };

    /** The spots on one part that face us, kept inside its outline. */
    const coat = Figure.dapple(J, F),
      dabs = (on, i, g, ok = () => true) =>
        coat
          .filter((q) => q.on === on && q.i === i && toCam(q.n) > 0.3 && ok(q))
          .map((q) => {
            const o = see(q.p),
              u = Sculpt.unit(Sculpt.cross(q.n, [0.3, 1, 0.2])),
              v = Sculpt.cross(q.n, u);
            if (g.at(o[0], o[1]) > -q.r * S * 0.55 - 3) return '';
            return P(
              sp.spots.c,
              Trace.through(
                Array.from({ length: 12 }, (_, k) => {
                  const a = k * 0.5236,
                    r = Figure.blot(q.r, a, q.turn);
                  let [x, y] = see(Rig.add(Rig.add(q.p, u, r * Math.cos(a)), v, r * Math.sin(a)));
                  for (let n = 0; n < 6 && g.at(x, y) > -3; n++)
                    [x, y] = [o[0] + (x - o[0]) * 0.86, o[1] + (y - o[1]) * 0.86];
                  return [x, y];
                })
              )
            );
          })
          .join('');

    // Fur that darkens towards a hand, a foot or the end of a tail does so in two steps, each with a slow wave in its edge. `far` says how
    // far a point is from the dark end, in units, and `g` is the part it lies on.
    const ragged = (x, y) =>
        0.05 * Math.sin(x * 0.13 + y * 0.05) + 0.04 * Math.sin(y * 0.12 - x * 0.04),
      // Only the patch of page a stain can reach is searched: `spots` are the points it spreads from.
      stain = (g, far, reach, col, alpha, spots, wide = 0.12) => {
        const r = (reach + wide) * S,
          box = [0, 1, 2, 3].map((k) =>
            k < 2
              ? Math.max(g.box[k], Math.min(...spots.map((q) => q[k])) - r)
              : Math.min(g.box[k], Math.max(...spots.map((q) => q[k - 2])) + r)
          );
        return box[0] < box[2] && box[1] < box[3]
          ? P(
              col,
              Trace.shape(
                (x, y) => {
                  const u = (far(x, y) + ragged(x, y) - reach) * S;
                  return u > 9 ? u : Math.max(g.at(x, y), u);
                },
                boxOf(box, 6),
                { cell: 6, tol: 0.35 }
              ),
              ' opacity="' + alpha + '"'
            )
          : '';
      };
    // The rust of a wallaby lies over neck, shoulders and the top of the arms like a small cape.
    const nape0 = see(at(J.chest, 0, 0.35, -0.3)),
      mantle = sp.rufous
        ? (g, off = () => 9) =>
            stain(
              g,
              (x, y) =>
                Math.max(
                  Math.hypot(x - nape0[0], (y - nape0[1]) * 1.2) / S,
                  sp.rc * 1.36 + 1.5 - off(x, y)
                ),
              sp.rc * 1.36,
              sp.rufous,
              0.62,
              [nape0]
            )
        : () => '';

    // ── tail ──
    let tailArt = '';
    if (F.plume) {
      const dark = (list) => solid(keep(group(list.map(dist2), 3)), sp.crown, { light: [6, 10] }).art;
      tailArt = layer('plume', st.tag, dark(F.plume)) + layer('throat', st.tag, dark([F.throat]));
    }
    if (F.tail) {
      const t = keep(group([{ ...F.tail, root: 0 }]));
      tailArt = solid(t, C, { light: [6, 10] }).art;
      tailArt += dabs('tail', 0, t);
      if (sp.paw) {
        const tip = see(J.tail[J.tail.length - 1]),
          far = (x, y) => Math.hypot(x - tip[0], y - tip[1]) / S;
        tailArt +=
          stain(t, far, 1.75, sp.dark, 0.42, [tip]) + stain(t, far, 0.95, sp.dark, 0.6, [tip]);
      }
      const root = see(J.tail[1]);
      tailArt = joint('tail', root, moved(m.tail && m.tail(root), tailArt), 'tail' + st.tag);
    }

    // ── legs: a planted leg belongs to the body, a raised or folded one is a shape of its own ──
    const torso = F.torso.filter((q) => !q.only3).map(dist2),
      trunk3 = Flat.front(torso[0].beads),
      hipZ = depth(J.back[0]),
      // What already lies over the edge of the body.
      laid = [],
      merged = [],
      legArt = ['', ''],
      // How far up a leg from its foot, for fur that darkens towards the foot.
      ends = (leg) => [-sp.feet.back, sp.feet.toes[1][1]].map((z) => see(at(leg.foot, 0, 0, z))),
      sock = sp.feet?.sock ?? sp.feet?.step[0],
      boot = (leg) => {
        const [h, t] = ends(leg),
          v = [t[0] - h[0], t[1] - h[1]],
          l = v[0] * v[0] + v[1] * v[1] || 1;
        return (x, y) => {
          const k = clampT(((x - h[0]) * v[0] + (y - h[1]) * v[1]) / l);
          return Math.hypot(x - h[0] - v[0] * k, y - h[1] - v[1] * k) / S - sock;
        };
      },
      boots = (g, leg) =>
        sp.paw
          ? stain(g, boot(leg), 0.8, sp.paw, 0.38, ends(leg), sock + 0.12) +
            stain(g, boot(leg), 0.42, sp.paw, 1, ends(leg), sock + 0.12)
          : '',
      legBack = ['', ''];
    F.legs.forEach((leg) => {
      const ahead = Math.max(depth(leg.knee), depth(leg.ankle)) - hipZ;
      leg.own =
        J.P.sit ||
        leg.foot[8] < 0.75 ||
        ahead > sp.rp * 0.62 ||
        depth(leg.ankle) < hipZ - 0.8 ||
        !!J.P.air;
      // A leg on the far side of a turned body comes out from behind the belly.
      const under = dist2(leg.limb).beads.filter(
        (b) => b[3] > 0.3 && torso[0].at(b[0], b[1], 0) < -12
      );
      leg.behind =
        leg.own &&
        (depth(leg.ankle) < hipZ - 0.5 ||
          (under.length > 2 && under.every((b) => b[4] + b[2] / S < trunk3(b[0], b[1])[0])));
      // A leg kicked back on the near side runs on from the trunk in one line, unless it has to swing.
      if (leg.behind && !m.leg && depth(leg.hip) > hipZ + 0.1) leg.own = leg.behind = false;
      if (!leg.own) merged.push(dist2({ ...leg.limb, root: 0 }));
    });
    // Tako's tentacles that leave the trunk on our side run out of it with a soft web between them. The others come from behind.
    const legs8 = (F.skirt || []).map((q) => {
        const b = Flat.beads(q.p.p, 5),
          mean = (from, to) =>
            b
              .slice(Math.round(from * b.length), Math.round(to * b.length))
              .reduce((a, e, i, l) => a + e[4] / l.length, 0);
        return { b, z: mean(0.35, 0.9), front: mean(0.2, 0.5) > hipZ - 0.35, i: b.length };
      }),
      webs = legs8
        .filter((q) => q.front)
        .map((q) => ({
          ...dist2({
            t: 'T',
            beads: q.b
              .slice(0, Math.round(q.b.length * 0.46))
              .map((e) => [e[0], e[1], e[2] - 9 * clampT((e[3] - 0.26) / 0.14), ...e.slice(3)]),
          }),
          k: 1.2,
        })),
      body = keep(group([...torso, ...merged, ...webs], 26)),
      torsoOnly = group(torso, 26),
      B = solid(body, C, { light: [10, 15] });
    /** The line between two toes. It starts where their outlines meet and runs up between them, thinning out to nothing. */
    const cleft = (foot, A, B, long) => {
      const [x, y, r] = A.beads[A.beads.length - 1],
        gap = (u, v) => A.at(u, v, 0) - B.at(u, v, 0),
        on = [];
      for (let i = 0; i < 48; i++) {
        const [p, q] = [i, i + 1].map((k) => [
          x + r * Math.cos((k * Math.PI) / 24),
          y + r * Math.sin((k * Math.PI) / 24),
        ]);
        if (gap(...p) < 0 !== gap(...q) < 0 && Math.abs(foot.at(...p)) < 5) on.push(p);
      }
      if (!on.length) return '';
      let p = on.reduce((u, v) => (v[1] > u[1] ? v : u)),
        way = null;
      const run = [];
      for (let i = 0; i <= 9; i++) {
        // Back onto the seam, where a point is as far inside one toe as inside the other.
        for (let n = 0; n < 2; n++) {
          const d = gap(...p),
            gx = gap(p[0] + 0.5, p[1]) - gap(p[0] - 0.5, p[1]),
            gy = gap(p[0], p[1] + 0.5) - gap(p[0], p[1] - 0.5),
            l = gx * gx + gy * gy;
          if (l > 0.05) p = [p[0] - (gx * d) / l, p[1] - (gy * d) / l];
          if (!n) {
            const m = Math.sqrt(l) || 1;
            let t = [-gy / m, gx / m];
            if (
              way
                ? t[0] * way[0] + t[1] * way[1] < 0
                : A.at(p[0] + t[0] * 3, p[1] + t[1] * 3, 0) >
                  A.at(p[0] - t[0] * 3, p[1] - t[1] * 3, 0)
            )
              t = [-t[0], -t[1]];
            way = t;
          }
        }
        run.push([p[0], p[1], way]);
        p = [p[0] + (way[0] * long) / 9, p[1] + (way[1] * long) / 9];
      }
      // One bend is enough: the seam itself wobbles where the toes run into the foot.
      const [a0, m0, b0] = [run[0], run[5], run[9]],
        out = [a0[0] - a0[2][0] * 5, a0[1] - a0[2][1] * 5],
        q = [m0[0] * 2 - (out[0] + b0[0]) / 2, m0[1] * 2 - (out[1] + b0[1]) / 2],
        w = Math.min(4, r * 0.22),
        nx = -(b0[1] - out[1]),
        ny = b0[0] - out[0],
        l = Math.hypot(nx, ny) || 1,
        [ex, ey] = [(nx / l) * w, (ny / l) * w],
        pt = (x, y) => n1(x) + ' ' + n1(y);
      return P(
        PAW.line,
        'M' +
          pt(out[0] + ex, out[1] + ey) +
          'Q' +
          pt(q[0] + ex * 0.6, q[1] + ey * 0.6) +
          ' ' +
          pt(b0[0], b0[1]) +
          'Q' +
          pt(q[0] - ex * 0.6, q[1] - ey * 0.6) +
          ' ' +
          pt(out[0] - ex, out[1] - ey) +
          'Z'
      );
    };
    // Crossed legs close the lap: both thighs are one shape with the feet on top, and no sliver of belly shows between them.
    const lap =
      J.P.sit &&
      F.legs.length === 2 &&
      F.legs.every((leg) => leg.own) &&
      Math.abs(see(F.legs[0].ankle)[0] - see(F.legs[1].ankle)[0]) <
        0.7 * Math.abs(see(F.legs[0].knee)[0] - see(F.legs[1].knee)[0]);
    const footArt = (leg) => {
      const f = leg.foot,
        rays = leg.pad.filter((e) => e.t === 'T').map((e) => dist2({ ...e, k: 0.1 })),
        q = keep(group([...rays, ...leg.pad.filter((e) => e.t === 'E')]));
      // On a paw darker than the outline the line between the toes has to be darker still.
      q.line =
        sp.paw && Things.bright(PAW.dark) > Things.bright(sp.paw) ? shadeOf(sp.paw, 0.5) : PAW.dark;
      // The foot is the end of its leg: over the shin its line comes in from both sides and thins out to nothing, so the two are one shape.
      const shin = group([{ ...leg.limb, root: 0 }]),
        open = 0.62 * sp.leg.r[2] * S;
      let a = solid(
        q,
        { ...PAW, dark: q.line },
        {
          light: [4, 7],
          lit: (x, y) =>
            Math.max(
              q.at(x, y, shin.at(x, y) < -4 ? 1 : -0.4, 'skin'),
              q.at(x + 4, y + 7, 0, true)
            ),
          ink: lap
            ? null
            : (x, y) => {
                const d = q.at(x, y - Flat.DROP, 0);
                return Math.abs(d) > 12
                  ? d
                  : q.at(
                      x,
                      y - Flat.DROP,
                      (Flat.EDGE + 5) * clampT(1 + (shin.at(x, y) + 2) / open) - 5
                    );
              },
        }
      ).art;
      if (!sp.bill && toCam([-f[3], -f[4], -f[5]]) > 0.3) {
        // The sole faces us: show the pads.
        const flat = [
          ...f.slice(0, 3),
          ...f.slice(6, 9),
          -f[3],
          -f[4],
          -f[5],
          ...at(f, 0, -Rig.ANKLE * sp.foot.h, 0),
        ];
        a += Flat.lay(
          flat,
          Figure.soles(sp, leg.d)
            .map(([x, z, rx, rz]) => ell(x * S, -z * S, rx * S, rz * S, sp.pad))
            .join('')
        );
      } else
        for (const [i, j] of [
          [0, 1],
          [2, 1],
        ])
          a += cleft(q, rays[i], rays[j], sp.feet.toes[i][2] * S * 1.5);
      return a;
    };
    const [p0, p1, p2] = J.back,
      fwd = dir(J.pelvis, 0, 0, 1),
      fwd2 = dir(J.chest, 0, 0, 1);
    const patch = (k, sink) =>
      group([
        {
          t: 'T',
          p: [
            [...Rig.add(p0, fwd, sp.rp * 0.52), sp.rp * k],
            [...Rig.add(p1, Rig.mid(fwd, fwd2), sp.rb * 0.56), sp.rb * k * 0.98],
            [...Rig.add(p2, fwd2, sp.rc * 0.5), sp.rc * k * 0.92],
          ].map((q) => [q[0], q[1] - sink, q[2], q[3]]),
        },
      ]);
    /**
     * The pale belly runs on where a limb grows out of the trunk and is covered only by what stands well in front of the trunk.
     * So a shoulder has no round end lying on the chest.
     */
    const egg = sp.tako || toCam(fwd) <= 0.1 ? null : patch(0.7, 0.08),
      give = (list) => {
        if (!egg) return null;
        const own = Flat.front(list),
          // A limb that stays over the belly covers all it passes. One that leaves it gives way more the nearer its root.
          deep = Math.max(
            ...list.map((b) => (b[3] > 0.32 && b[3] < 0.8 ? b[2] - egg.at(b[0], b[1]) : -99))
          ),
          over = 140 * clampT((deep - 12) / 22);
        if (over > 120) return null;
        return (x, y) => {
          const e = egg.at(x, y) + over;
          if (e > 14) return e;
          const [z, t] = own(x, y),
            u = clampT((t - 0.1) / 0.4);
          return Math.max(e + 70 * u * u * (3 - 2 * u), (z - trunk3(x, y)[0] - 0.6) * S * 0.7);
        };
      };
    /** Below a thigh that lies across the belly there is no more belly: how far a point is under the core of that thigh, if it is one. */
    const below = (list) => {
      const a = list[0],
        z = list[list.length - 1],
        m = list[list.length >> 1];
      if (!egg || Math.abs(z[0] - a[0]) < 1.2 * Math.abs(z[1] - a[1]) || egg.at(m[0], m[1]) > 0)
        return null;
      const way = Math.sign(z[0] - a[0]);
      return (x, y) => {
        let i = 1;
        while (i < list.length - 1 && (list[i][0] - x) * way < 0) i++;
        const [p, q] = [list[i - 1], list[i]],
          k =
            Math.abs(q[0] - p[0]) < 0.5
              ? 0.5
              : Math.max(-1, Math.min(2, (x - p[0]) / (q[0] - p[0])));
        // Behind the hip the belly goes on.
        return y - p[1] - k * (q[1] - p[1]) - 0.6 * m[2] - 2 * Math.max(0, (a[0] - x) * way);
      };
    };
    const across = [];
    /** A thigh comes out through the belly where it is really in front, and there it has a line that fades towards the hip. */
    const cover = (list) => {
      if (!egg) return null;
      const own = Flat.front(list),
        low = below(list);
      if (low) across.push(low);
      return (x, y, ink) => {
        const e = low ? Math.max(egg.at(x, y), low(x, y)) : egg.at(x, y);
        if (e > 24) return e;
        const [z, t] = own(x, y);
        // The two edges meet in a round corner.
        return (
          -Flat.soft(-e, (trunk3(x, y)[0] + 0.3 - z) * S * 0.7, 26) +
          (ink ? 6.4 * clampT((t - 0.15) / 0.25) : 0)
        );
      };
    };
    /**
     * The line round a limb that grows out of the trunk. It comes up from nothing at the root, sooner where the limb stands well in front
     * of the trunk, and soon where it has to be `early`.
     */
    const inkOf = (q, shapes, list, early) => {
      const full = group(
          shapes.map((e) => ({ ...e, root: 0 })),
          9
        ),
        own = Flat.front(list),
        { DROP, EDGE } = Flat;
      return (x, y) => {
        const d = q.at(x, y - DROP, EDGE),
          e = d < -EDGE ? 99 : full.at(x, y - DROP, 0);
        if (Math.abs(e) > 12) return Math.min(d, e);
        const [z, t] = own(x, y),
          k = Math.max(
            early ? clampT((t - 0.1) / 0.2) : 0,
            clampT((z - trunk3(x, y)[0] - 0.1) / 0.8)
          );
        return Math.min(d, full.at(x, y - DROP, (EDGE + 1.5) * k - 1.5));
      };
    };
    F.legs.forEach((leg, i) => {
      let a = '';
      if (leg.own) {
        const g = keep(group([leg.limb])),
          b = dist2(leg.limb).beads,
          hide = lap || leg.behind ? null : cover(b);
        if (!leg.behind) laid.push(g);
        if (lap && !i) {
          const [u, v] = F.legs.map((q) => dist2(q.limb)),
            K = 130,
            q = {
              box: Page.join(u.box, v.box),
              at: (x, y, w = 0, lit) => {
                const d = u.at(x, y, w, lit),
                  e = v.at(x, y, w, lit),
                  h = Math.max(0, K - Math.abs(d - e)) / K;
                return Math.min(d, e) - h * h * K * 0.25;
              },
            };
          a =
            solid(q, C, { edge: 0, light: [7, 11] }).art + F.legs.map((o) => boots(q, o)).join('');
        } else if (!lap)
          a = solid(
            g,
            C,
            leg.behind ? { light: [7, 11] } : { light: [7, 11], hide, ink: inkOf(g, [leg.limb], b) }
          ).art;
        // The dark of the feet stops where the belly comes over the thigh.
        a +=
          dabs('leg', i, g) +
          (lap
            ? ''
            : boots(
                hide
                  ? {
                      box: g.box,
                      at: (x, y) => {
                        const d = g.at(x, y);
                        return d > 9 ? d : Math.max(d, -hide(x, y));
                      },
                    }
                  : g,
                leg
              ));
      }
      a += footArt(leg);
      const hip = see(leg.hip);
      legArt[i] = layer(
        SIDE[i] + (leg.own ? '-leg' : '-foot'),
        st.tag,
        leg.own && m.leg ? '<g>' + m.leg[i](hip) + a + '</g>' : a
      );
      if (leg.own && !leg.behind) {
        const r = Flat.rimOf([leg.limb], C);
        legBack[i] = layer(
          SIDE[i] + '-leg-outline',
          st.tag,
          m.leg ? '<g>' + m.leg[i](hip) + r + '</g>' : r
        );
      }
    });

    // ── body ──
    let bodyArt = B.art;
    if (sp.paw)
      for (const leg of F.legs)
        if (!leg.own)
          bodyArt += boots(
            { box: body.box, at: (x, y) => Math.max(body.at(x, y), 8 - torsoOnly.at(x, y)) },
            leg
          );
    bodyArt += mantle(torsoOnly);
    if (!sp.tako && toCam(fwd) > 0.1) {
      const whole = patch(0.7, 0.08),
        q = across.length
          ? {
              box: whole.box,
              at: (x, y) => across.reduce((d, f) => Math.max(d, f(x, y)), whole.at(x, y)),
            }
          : whole;
      bodyArt +=
        P(
          sp.bellyShade,
          Flat.inside(q, (x, y) => torsoOnly.at(x, y) + 9)
        ) +
        P(
          sp.belly,
          Flat.inside(q, (x, y) => Math.max(torsoOnly.at(x, y) + 9, q.at(x + 9, y + 17)))
        );
    }
    if (sp.curl && toCam(fwd2) > 0.2)
      for (const [x, y, d] of [
        [-0.62, -0.72, 1],
        [0.55, -0.78, -1],
        [-0.05, -1.25, 1],
        [0.6, -1.85, -1],
        [-0.6, -1.9, 1],
      ])
        bodyArt += Flat.lay(
          frame(J.chest, x, y, sp.rc),
          L(
            sp.bellyShade,
            5.5,
            'M' +
              -16 * d +
              ' 0Q' +
              -4 * d +
              ' 14 ' +
              6 * d +
              ' 0M' +
              2 * d +
              ' 5Q' +
              12 * d +
              ' 12 ' +
              17 * d +
              '-3'
          )
        );
    if (sp.spots) {
      const bib = patch(0.7, 0.08);
      bodyArt += dabs('body', 0, torsoOnly, (q) => {
        const o = see(q.p);
        return bib.at(o[0], o[1]) > q.r * S + 5;
      });
      F.legs.forEach((leg, i) => {
        if (!leg.own)
          bodyArt += dabs('leg', i, body, (q) => {
            const o = see(q.p);
            return bib.at(o[0], o[1]) > q.r * S + 5;
          });
      });
    }

    // ── Tako's resting tentacles ──
    /** Suckers on the page, each as an oval that narrows as it turns away, on the part of the tentacle that is really there. */
    const cups = (list, q) =>
      list
        .map(({ p, v, n, r }) => {
          const face = toCam(n),
            o = see(p);
          return face < 0.16 || q.at(o[0], o[1]) > -r * S * 0.4
            ? ''
            : Flat.lay(Sculpt.aim(p, v, n), ell(0, 0, r * S, r * S, sp.pad));
        })
        .join('');
    const skirt = legs8.map(({ b, z, front }) => {
      // The line round a tentacle comes up where it leaves the web. One from behind is a whole shape that the trunk covers.
      const shape = {
          t: 'T',
          k: 0,
          root: front ? 1 : 0,
          beads: front
            ? b.map((e) => [e[0], e[1], e[2], 0.12 + 0.38 * clampT((e[3] - 0.3) / 0.2), e[4], e[5]])
            : b,
        },
        q = keep(group([shape])),
        s = solid(q, C, { light: [6, 10], lamp: front ? group([body, q], 0) : null });
      return {
        z,
        front,
        a:
          s.art +
          cups(
            Figure.suckers(
              b.map((e) => e[5]),
              0.36,
              0.97,
              [0, 0, 1.1]
            ),
            q
          ),
      };
    });

    // ── head ──
    /** Cheek fur grows out of the outline of the face as it stands on the page, so it keeps clean points however far the head turns. The far cheek shows less of it. */
    function whiskery() {
      const h = sp.cheeks;
      if (!h) return [];
      const bones = group(F.skull.map(dist2), 16);
      return [-1, 1].flatMap((d) => {
        const away = toCam(dir(J.head, d, 0, 0)),
          v = dir(J.head, d, 0, 0),
          w = dir(J.head, 0, 1, 0),
          unit2 = ([x, y]) => {
            const l = Math.hypot(x, y) || 1;
            return [x / l, y / l];
          },
          out = unit2([v[0], -v[1]]),
          up = unit2([w[0], -w[1]]);
        return (
          away < -0.16
            ? [
                [0.3, 0.62],
                [-0.24, 0.52],
              ]
            : [
                [0.42, 0.72],
                [0, 0.95],
                [-0.42, 0.72],
              ]
        ).map(([dy, l], i) => {
          let [x, y] = see(at(J.head, 0, h.y + dy * h.s, 0.2));
          for (let n = 0; n < 60 && bones.at(x, y) < -1; n++)
            [x, y] = [x + out[0] * 3.5, y + out[1] * 3.5];
          const L3 = l * h.s * S,
            sag = 0.12 + i * 0.16,
            p = (t, r) => [
              x + out[0] * L3 * t - up[0] * L3 * sag * t * t,
              y + out[1] * L3 * t - up[1] * L3 * sag * t * t,
              r * h.s * S,
              clampT(t),
              0,
              [0, 0, 0, 0],
            ];
          return {
            t: 'T',
            m: 'fur',
            k: 0.1,
            lock: 1,
            beads: [
              p(-0.45, 0.34),
              p(-0.2, 0.33),
              p(0.05, 0.28),
              p(0.3, 0.215),
              p(0.55, 0.145),
              p(0.78, 0.08),
              p(1, 0.02),
            ],
          };
        });
      });
    }
    const locks = [...F.locks.filter((q) => !q.cheek && (q.lock || sp.curl)), ...whiskery()],
      headG = keep(group([...F.skull, ...locks].map(dist2), 16)),
      skullG = group(F.skull.map(dist2), 16),
      HS = solid(headG, sp.crown || C, {
        light: [12, 18],
        lit:
          !sp.curl && locks.length
            ? Flat.furLight(headG, skullG, locks.map(dist2), [12, 18])
            : null,
      });
    // The head throws a soft shadow on the chest.
    const cast = P(
      sp.dark,
      Trace.shape(
        (x, y) => Math.max(body.at(x, y) + 1, headG.at(x - 5, y - 24)),
        boxOf(body.box, 6)
      ),
      ' opacity=".2"'
    );
    const M = {
      // What lies below the mouth goes down with the jaw.
      blob: (id, col, pts) =>
        P(
          col,
          Trace.through(
            pts.map(([x, y, z]) => [
              ...face.wrap(
                x,
                y < sp.mouth.y
                  ? y -
                      sp.drop *
                        clampT((sp.mouth.y - y) / (sp.mouth.y - sp.chin)) *
                        clampT(1.5 - Math.abs(x) / sp.gape)
                  : y,
                headG
              ),
              z,
            ])
          )
        ),
      both: (id, col, pts) =>
        [-1, 1].map((d) =>
          M.blob(
            id,
            col,
            pts.map(([x, y, z]) => [x * d, y, z])
          )
        ),
      dots: (col, list) =>
        list.flatMap(([x, y, r, h]) =>
          (x ? [-1, 1] : [1]).map((d) =>
            Flat.lay(face.lay(d * x, y, 1), ell(0, 0, r * S, (h || r) * S, col))
          )
        ),
      spots: (list) =>
        list.map(([x, y, r]) => Flat.lay(face.lay(x, y, 1), ell(0, 0, r * S, r * S, sp.light))),
    };
    const clip = 'fauna-head' + st.tag,
      hc = see(J.head.slice(9));
    const bare = sp.curl ? headG : skullG,
      // A soft light along the brow, on the side the light comes from.
      sheen = P(
        sp.light,
        Trace.shape(
          (x, y) => {
            const d = bare.at(x, y) + 11,
              X = x - hc[0],
              Y = y - hc[1],
              w = clampT((-(X * 0.66 + Y * 0.75) / (Math.hypot(X, Y) || 1) - 0.74) / 0.2);
            return Math.max(d, -(d + 9.5 * w ** 0.6), w > 0 ? -99 : 1);
          },
          boxOf(headG.box, 4),
          { least: 60 }
        ),
        sp.tako ? ' opacity=".8"' : ' opacity=".55"'
      );
    const bl = sp.blush;
    const cheeks = [-1, 1]
      .map((d) =>
        Flat.lay(
          face.lay(d * bl.x, bl.y, 0.7),
          ell(
            0,
            0,
            (0.46 + 0.1 * (st.mood.blush || 0)) * S,
            (0.21 + 0.09 * (st.mood.blush || 0)) * S,
            bl.c,
            st.mood.blush ? '' : ' opacity=".85"'
          )
        )
      )
      .join('');
    const marksOn = sp.marks(M),
      blobs = marksOn.filter((q) => q.startsWith('<path')).join('');
    // The shade of the head falls on its markings too.
    const dusk =
      blobs &&
      '<clipPath id="' +
        clip +
        '-m">' +
        blobs +
        '</clipPath><g clip-path="url(#' +
        clip +
        '-m)">' +
        P(sp.dark, HS.body + HS.lit, ' fill-rule="evenodd" opacity=".17"') +
        '</g>';
    let headArt =
      HS.art +
      '<clipPath id="' +
      clip +
      '"><path d="' +
      HS.body +
      '"/></clipPath><g id="markings' +
      st.tag +
      '" clip-path="url(#' +
      clip +
      ')">' +
      marksOn.join('') +
      dusk +
      cheeks +
      '</g>' +
      sheen;
    if (sp.curl)
      for (const [x, y, r] of [
        [-1.05, 1.92, -20],
        [0.12, 2.28, 8],
        [1.1, 1.98, 30],
        [-0.3, 1.66, -8],
      ])
        headArt += Flat.lay(
          face.lay(x, y, 0.8),
          g('rotate(' + r + ')', L(sp.shade, 5.5, 'M-15 6C-13-9 7-12 13 0C16 7 6 12 2 5'))
        );
    let hairs = '';
    if (sp.whiskers)
      for (const d of [-1, 1])
        for (const [y, dy, len] of [
          [-1.0, 0.24, 1.75],
          [-1.22, -0.06, 1.9],
          [-1.44, -0.36, 1.7],
        ]) {
          const q = [
              face.put(d * 0.86, y),
              see(at(J.head, d * (0.86 + len * 0.6), y + dy * 0.62, 1.7)),
              see(at(J.head, d * (0.95 + len), y + dy * 0.9 - 0.12, 0.9)),
            ].map((v) => n1(v[0]) + ' ' + n1(v[1])),
            w = 'M' + q[0] + 'Q' + q[1] + ' ' + q[2];
          hairs += L(sp.dark, 5.4, w) + L(sp.whiskers, 2.8, w);
        }
    headArt += layer('whiskers', st.tag, hairs);
    const hides = J.arms.map((a, k) =>
        a.name === 'brow' && !m.arm[k] && !m.fore[k]
          ? group([F.arms[k].limb, ...F.arms[k].hand], 9)
          : null
      ),
      veiled = (x) =>
        [
          [0, 0],
          [-0.5, 0],
          [0.5, 0],
          [-0.4, 0.3],
          [0.4, 0.3],
        ].filter(([u, v]) => {
          const q = face.put(x + u * sp.eye.r, sp.eye.y + v * sp.eye.r);
          return hides.some((h) => h && h.at(q[0], q[1]) < 0);
        }).length > 2;
    // What turns away with the head ends at its outline.
    const within = (art) => '<g clip-path="url(#' + clip + ')">' + art + '</g>';
    for (const i of [0, 1])
      headArt += layer(
        SIDE[i] + '-eye',
        st.tag,
        within(
          Flat.lay(
            face.lay((i ? 1 : -1) * sp.eye.x, sp.eye.y, 0.5),
            eyeArt(sp, st, i, cc, st.tag, m, veiled((i ? 1 : -1) * sp.eye.x))
          )
        )
      );
    if (F.bill) {
      const [jaw, bill] = F.bill.map((shape) => keep(group([dist2(shape)], 0)));
      const beak = { ...sp.crown, fur: '#25273a', shade: '#12172b', dark: '#111326' };
      const ridge = F.bill[1].p.slice(1, -2).map(([x, y, z, r]) => see([x, y + r * 0.47, z]));
      const pt = ([x, y]) => n1(x) + ' ' + n1(y);
      let stroke = 'M' + pt(ridge[0]);
      for (let i = 1; i < ridge.length - 1; i++) {
        const [x, y] = ridge[i], [u, v] = ridge[i + 1];
        stroke += 'Q' + pt([x, y]) + ' ' + pt([(x + u) / 2, (y + v) / 2]);
      }
      // Rotate the lower mandible about its root, keeping the bill rigid while talking.
      const pivot = see(F.bill[0].p[0]);
      const angle = (shape) => {
        const tip = see(shape.p[shape.p.length - 1]);
        return Math.atan2(tip[1] - pivot[1], tip[0] - pivot[0]);
      };
      const delta = angle(F.bill[1]) - angle(F.bill[0]);
      const hinge = !st.hush && m.hinge && m.hinge(pivot, Math.sin(delta) * 180 / Math.PI);
      const lower = solid(jaw, { ...beak, fur: '#b55254' }, { light: [4, 6] }).art;
      headArt += layer('bill', st.tag,
        moved(hinge, lower) +
        solid(bill, beak, { light: [4, 7], edge: 3 }).art + L('#686b81', 3.2, stroke));
    } else headArt += layer(
      'mouth',
      st.tag,
      within(Flat.lay(face.lay(0, sp.mouth.y, 0.35), mouthArt(sp, st, cc, m)))
    );
    if (sp.nose.kind !== 'none')
      headArt += layer(
        'nose',
        st.tag,
        Flat.lay(face.lay(0, sp.nose.y, 0.3, sp.nose.d * 0.55), noseArt(sp))
      );
    if (st.mood.tears)
      for (const d of [-1, 1]) {
        // A yawn squeezes out only one, and none hangs off the far side of the head.
        if ((st.mood.tears < 1 && d < 0) || toCam(dir(J.head, d, 0, 0)) < -0.2) continue;
        const q = face.put(d * (sp.eye.x + sp.eye.r * 1.12), sp.eye.y - 0.06);
        headArt += g(
          'translate(' + n1(q[0]) + ' ' + n1(q[1]) + ') rotate(' + d * -38 + ')',
          P('#6db9ea', 'M0-17C13 2 13 15 0 16C-13 15-13 2 0-17Z') + ell(-3.5, 6, 3, 4, WHITE)
        );
      }

    // ── ears ──
    let earBox = null;
    const earArt = F.ears.map((e) => {
      // An ear is a flat thing: it narrows as its opening turns away from us.
      const narrow =
          sp.ears.kind === 'long' || sp.ears.kind === 'point'
            ? Math.max(0.5, Math.hypot(e.f[0], e.f[1], e.f[2] * 0.4)) / 0.95
            : 1,
        q = keep(
          group(
            narrow < 1
              ? e.p.map((t) => ({ ...t, p: t.p.map((v) => [v[0], v[1], v[2], v[3] * narrow]) }))
              : e.p,
            12
          )
        ),
        ec = colours(sp, e.p[0].m === 'ear' ? 'ear' : 'fur', dark),
        E = sp.ears,
        put = (x, y, z) => see(at(e.f, x * e.d, y, z)).slice(0, 2),
        // The lining of an ear that opens sideways must not slide out over its edge.
        front = 0.8 * Math.max(0.1, e.f[8]) ** 2,
        // The inside of an ear stays inside its outline, however far the head turns.
        inset = (pts, rim) =>
          Trace.through(
            pts.map(([x, y, sharp]) => {
              for (let n = 0; n < 8; n++) {
                const d = q.at(x, y) + rim;
                if (d <= 0) break;
                const u = q.at(x + 1, y) - q.at(x - 1, y),
                  v = q.at(x, y + 1) - q.at(x, y - 1),
                  l = Math.hypot(u, v) || 1;
                x -= (u / l) * d;
                y -= (v / l) * d;
              }
              return [x, y, sharp];
            })
          );
      earBox = Page.join(q.box, earBox);
      let a = solid(q, ec, {
        light: [6, 9],
        lit:
          E.fluff && E.kind === 'round'
            ? Flat.furLight(q, group([e.p[0]], 12), e.p.slice(1).map(dist2), [6, 9])
            : null,
      }).art;
      if (E.kind === 'long') {
        // Dark tips and fur-coloured roots, in the same two steps as the paws.
        const [t, r] = [put(0, E.r[1] + 0.3, 0), put(0, -0.55, 0)],
          to = (o) => (x, y) => Math.hypot(x - o[0], y - o[1]) / S;
        a +=
          stain(q, to(t), 1.15, sp.dark, 0.36, [t]) +
          stain(q, to(t), 0.72, sp.dark, 0.62, [t]) +
          stain(q, to(r), 0.72, sp.fur, 0.7, [r]);
      }
      if (E.kind === 'round' || E.kind === 'oval') {
        const [rx, ry, rz] = E.r,
          o = E.kind === 'oval' ? 0.1 : 0,
          ring = (kx, ky, dx, dy) =>
            Array.from({ length: 10 }, (_, i) =>
              put(
                dx + Math.cos((i / 10) * 6.2832) * rx * kx,
                o + dy + Math.sin((i / 10) * 6.2832) * ry * ky,
                0.8 * rz
              )
            );
        a +=
          P(E.inner, inset(ring(0.66, 0.7, -0.04, -0.06), 6)) +
          P(E.deep, inset(ring(0.42, 0.5, -0.12, -0.14), 11));
        if (E.fluff) {
          // Long soft hair springs from the inner edge in one mass, fans out and hangs over the lower rim, as in 3D.
          const hair = group(
            [
              [50, 0.86, 0.27],
              [22, 1.16, 0.33],
              [-6, 1.0, 0.36],
              [-34, 1.34, 0.37],
              [-62, 1.16, 0.32],
            ].map(([turn, l, r]) => {
              const [u, v] = [
                  Math.cos((turn * Math.PI) / 180) * l * 1.3,
                  Math.sin((turn * Math.PI) / 180),
                ],
                pt = (t, sag, w) => [
                  ...at(
                    e.f,
                    e.d * (-0.52 * rx + u * t),
                    (-0.02 + v * 0.22) * ry + v * l * 1.3 * t - sag,
                    rz
                  ),
                  w,
                ];
              return dist2(
                Figure.T([pt(0, 0, r), pt(0.55, 0.02, r * 0.95), pt(1, 0.24, 0.04)], 'fur', {
                  k: 0.12,
                  lock: 1,
                })
              );
            }),
            6
          );
          earBox = Page.join(hair.box, earBox);
          a += solid(
            keep(hair),
            {
              fur: sp.light,
              shade: Things.mixed(sp.light, sp.fur, 0.42),
              dark: Things.mixed(sp.light, sp.dark, 0.5),
            },
            { edge: 3, light: [4, 8] }
          ).art;
        }
      } else if (E.kind === 'long')
        a +=
          P(
            E.inner,
            inset(
              [
                [-0.02, -0.5],
                [0.42, 0.4],
                [0.38, 1.1],
                [0.06, 1.85, 1],
                [-0.28, 1.1],
                [-0.34, 0.4],
              ].map(([x, y, z]) => [...put(x, y, 0.5), z]),
              6
            )
          ) +
          P(
            E.deep,
            inset(
              [
                [0.0, -0.4],
                [0.2, 0.4],
                [0.05, 1.25, 1],
                [-0.2, 0.4],
              ].map(([x, y, z]) => [...put(x, y, 0.55), z]),
              11
            )
          );
      else if (E.kind === 'point')
        a +=
          P(
            E.inner,
            inset(
              [
                [-0.55, -0.2],
                [0.02, -0.4],
                [0.62, -0.1],
                [0.4, 0.75],
                [0.12, 1.42, 1],
                [-0.26, 0.7],
              ].map(([x, y, z]) => [...put(x, y, front), z]),
              6
            )
          ) +
          P(
            E.deep,
            inset(
              [
                [-0.3, -0.2],
                [0.3, -0.2],
                [0.08, 0.95, 1],
              ].map(([x, y, z]) => [...put(x, y, front), z]),
              11
            )
          );
      if (e.drop) {
        // A few long waves in the fur of the ear.
        const b = dist2(e.p[0]).beads,
          k = (t) => b[Math.round(t * (b.length - 1))];
        for (const [t0, t1, o] of [
          [0.34, 0.62, -0.32],
          [0.5, 0.84, 0.12],
          [0.66, 0.94, -0.36],
        ]) {
          const p = k(t0),
            q = k((t0 + t1) / 2),
            r = k(t1),
            x = (v) => v[0] + o * v[2];
          a += L(
            ec.dark,
            5,
            'M' +
              n1(x(p)) +
              ' ' +
              n1(p[1]) +
              'Q' +
              n1(x(p) + e.d * 15) +
              ' ' +
              n1((p[1] + q[1]) / 2) +
              ' ' +
              n1(x(q)) +
              ' ' +
              n1(q[1]) +
              'T' +
              n1(x(r)) +
              ' ' +
              n1(r[1])
          );
        }
      }
      const root = see(e.drop ? e.drop[0] : at(e.f, 0, -0.5, 0));
      return moved(
        m.ears &&
          Motion.run(
            'rotate',
            st.loop,
            Motion.about(
              root,
              m.ears.map(([t, v]) => [t, v * -e.d * (E.kind === 'drop' ? 1.5 : 0.8)])
            )
          ),
        a
      );
    });

    // ── arms ──
    const ON_FACE = ['guard', 'chin', 'mouth', 'brow', 'cheek'];
    const collared = ['scarf', 'bandana', 'bow-tie', 'cape'].includes(st.wear);
    /** The part of a coiled tip that is in front of what it holds. Its two ends have no line, for there it goes on behind. */
    const wraps = (e) => {
      const [f, z] = e.front,
        b = dist2(e).beads,
        runs = [];
      b.forEach((q, i) => {
        if (into(f, q[5])[2] > z)
          (i && runs.length && runs[runs.length - 1].to === i - 1
            ? runs[runs.length - 1]
            : (runs.push({ from: i }), runs[runs.length - 1])).to = i;
      });
      return runs
        .filter((r) => r.to - r.from > 2)
        .map(({ from, to }) => {
          const n = to - from,
            end = to === b.length - 1 ? 99 : to;
          return solid(
            keep(
              group([
                {
                  t: 'T',
                  k: 0,
                  root: 1,
                  beads: b
                    .slice(from, to + 1)
                    .map((q, i) => [
                      q[0],
                      q[1],
                      q[2],
                      0.12 +
                        0.38 * clampT(Math.min(from ? i : 9, end - from - i) / Math.min(3, n / 3)),
                      q[4],
                      q[5],
                    ]),
                },
              ])
            ),
            C,
            { light: [5, 8] }
          ).art;
        })
        .join('');
    };
    const arms = J.arms.map((a, i) => {
      const { limb, hand } = F.arms[i],
        beads = dist2(limb).beads,
        f = a.hand,
        s = sp.hand,
        n = beads.length - 1,
        hi = Math.round(n * 0.8),
        part = (list, root) => ({
          t: 'T',
          m: 'arm',
          k: 0.42,
          root,
          curl: sp.curl,
          beads: list.map((q, j) => [q[0], q[1], q[2], j / (list.length - 1), q[4], q[5]]),
        });
      // Folded tentacles are outlined all along, and the tip of the one behind is out of sight.
      const folded = sp.tako && a.name === 'fold',
        tucked = folded && !i;
      // Does the far end pass in front of the face?
      let hits = 0,
        onEar = 0;
      const thing =
        st.holds === i && Things.HELD[st.prop]
          ? [0.4, 1.1, 1.8].map((y) => at(J.held, 0, y, 0))
          : [];
      for (const q of [
        ...beads.slice(Math.round(n * 0.6)).map((b) => b[5]),
        at(f, 0, 0.5 * s, 0),
        ...thing,
      ]) {
        const p = Sculpt.into(J.head, q),
          v = see(q);
        // A thing held up is wide: it meets the head well before its middle does.
        if (headG.at(v[0], v[1]) < (thing.includes(q) ? 46 : 0))
          hits +=
            p[2] > (thing.length ? face.z(p[0], p[1]) - 0.15 : Math.max(0.7, face.z(p[0], p[1])))
              ? 1
              : -1;
        // Or in front of an ear that hangs?
        for (const e of (F.ears[i]?.drop || []).slice(1).map((o) => Sculpt.into(J.head, o)))
          if (Math.hypot(p[0] - e[0], p[1] - e[1]) < 1.1) onEar += p[2] > e[2] + 0.5 ? 1 : -1;
      }
      // What is held out ahead of a hanging ear is drawn over the ear.
      if (
        thing.length &&
        sp.ears.kind === 'drop' &&
        Sculpt.into(J.head, J.held.slice(9))[2] > sp.ears.z + 0.4
      )
        onEar = 1;
      // An arm that would go across the mouth on its way up passes behind the head instead.
      const lips = face.put(0, sp.mouth.y),
        atFace =
          ON_FACE.includes(a.name) ||
          (hits > 0 &&
            (thing.length > 0 ||
              group([part(beads, 0)], 0).at(lips[0], lips[1]) >
                sp.mouth.w * (1.2 + sp.drop * 0.6) * S)),
        over = atFace || onEar > 0,
        behind = depth(a.wrist) < depth(J.chest.slice(9)) - 0.35,
        // An arm behind the trunk keeps its outline all the way, for the trunk covers its root.
        root = folded || (behind && !over) ? 0 : 1;
      let upperArm = beads.slice(0, hi + 1),
        skin = null;
      // A forearm in front of the face comes over it from where the arm is furthest from the head, so the jaw still lies over the shoulder.
      let turnAt = 0,
        elbowed = false;
      if (atFace) {
        const j = beads.reduce(
          (k, b, q) => (q > 1 && headG.at(b[0], b[1]) > headG.at(beads[k][0], beads[k][1]) ? q : k),
          1
        );
        turnAt = j < 2 ? -1 : Math.min(0.92, beads[j][3]);
        // Bent straight up from under the chin, the arm shows only its forearm: the round end is the elbow and has a line of its own.
        elbowed = j < 2 && headG.at(beads[0][0], beads[0][1]) < beads[0][2] * 0.6;
      }
      // With `ring` only what is within that many units of the hand is drawn, over an arm that is already there. The
      // fur goes a little further than its outline, so the two pictures of one arm meet without a seam.
      const palm2 = see(at(f, 0, 0.5 * s, 0)),
        crop = (b, x, y, r) => [
          Math.max(b[0], x - r),
          Math.max(b[1], y - r),
          Math.min(b[2], x + r),
          Math.min(b[3], y + r),
        ];
      // Fingers that close round a thing are drawn over the thing, so the arm behind goes without them.
      const mitt =
        !sp.tako &&
        (a.kind === 'clasp' || (a.kind === 'grip' && st.holds === i && !!Things.HELD[st.prop]))
          ? hand.filter((q) => !q.digit || q.hid)
          : hand;
      const draw2 = (shapes, more = true, whole = false, edge, top = false, ring = 0) => {
        const q0 = keep(group([...shapes, ...(more && !tucked ? mitt : [])], 9));
        let q = ring
          ? {
              box: crop(q0.box, palm2[0], palm2[1], ring * S),
              at: (x, y, w = 0, lit = false) =>
                lit === true
                  ? q0.at(x, y, w, lit)
                  : Math.max(
                      q0.at(x, y, w, lit),
                      Math.hypot(x - palm2[0], y - palm2[1]) - ring * S - (w > 1 ? 0 : lit ? 6 : 4)
                    ),
            }
          : q0;
        const open = whole && root && !(top && atFace),
          own = open && !atFace ? give(beads) : null,
          // In front of a hanging ear, but still behind the face. An arm that swings is behind the head as well, so no gap opens beside it.
          past =
            over && !atFace && (top || !m.arm[i])
              ? (x, y) => headG.at(x, y - Flat.DROP) - Flat.EDGE
              : null,
          whole2 =
            top &&
            atFace &&
            group([...shapes.map((e) => ({ ...e, root: 0 })), ...(more ? mitt : [])], 9),
          near3 = top && atFace && Flat.front(beads),
          long =
            top &&
            atFace &&
            beads.reduce(
              (l, b, j) => (j ? l + Math.hypot(b[0] - beads[j - 1][0], b[1] - beads[j - 1][1]) : 0),
              0
            ),
          soon = (top || open) && inkOf(q, shapes, beads, atFace),
          ink = whole2
            ? (x, y) => {
                const d = whole2.at(x, y - Flat.DROP, Flat.EDGE);
                return elbowed ? d : Math.min(soon(x, y), Math.max(d, headG.at(x, y) - 2));
              }
            : soon || null;
        const hide = near3
            ? (x, y) => (near3(x, y)[1] - turnAt) * long
            : own && past
              ? (x, y) => Math.min(own(x, y), past(x, y))
              : own || past,
          lamp = whole && group([...shapes, ...(more && !tucked ? mitt : [])], 26);
        let art =
          (!open || top || m.arm[i] || J.skirt
            ? ''
            : Flat.closeUp(q, body, C, over ? [...laid, headG] : laid)) +
          solid(q, C, { light: [6, 10], edge, ink, hide, lamp }).art;
        if (hide)
          q = {
            box: q.box,
            at: (
              (f) =>
              (x, y, w = 0, lit) => {
                const d = f(x, y, w, lit);
                return d > 9 ? d : Math.max(d, -hide(x, y));
              }
            )(q.at),
          };
        if (whole) skin = q;
        // A hand held up at the chest has a dark wrist, not a rust one.
        const palm = see(at(f, 0, 0.3 * s, 0));
        art += mantle(q, (x, y) => Math.hypot(x - palm[0], y - palm[1]) / S);
        if (more && sp.paw) {
          const w = see(a.wrist),
            e = see(a.elbow),
            m = see(at(f, 0, 0.5 * s, 0.1)),
            l = Math.hypot(e[0] - w[0], e[1] - w[1]) || 1,
            up = (x, y) =>
              Math.max(
                ((x - w[0]) * (e[0] - w[0]) + (y - w[1]) * (e[1] - w[1])) / l / S,
                Math.hypot(x - m[0], y - m[1]) / S - 0.85 * s
              ),
            h = group(mitt),
            // Only the end of the arm is dark, so only that is looked at.
            end = crop(q.box, m[0], m[1], (1.9 * s + 1.4) * S);
          art += stain({ box: end, at: q.at }, up, 0.78, sp.primary || sp.paw, 0.38, [m], 0.85 * s + 0.12);
          art += solid(
            {
              box: end,
              at: (x, y, e2, lit) => {
                const a2 = h.at(x, y, e2, lit),
                  u = (up(x, y) + ragged(x, y) - 0.38) * S;
                return a2 <= u ? a2 : Math.min(a2, Math.max(q.at(x, y, e2, lit), u));
              },
            },
            TIP,
            { edge: 0, light: [5, 8] }
          ).art;
        }
        // Where the tip of a tentacle lies over itself it has a line of its own.
        if (more && sp.tako && !tucked && hand[0].again) {
          const b = dist2(hand[0]).beads;
          art += solid(group([part(b.slice(Math.round(b.length * hand[0].again)), 1)]), C, {
            light: [5, 8],
          }).art;
        }
        if (more && (top || !atFace || !whole)) art += marked ??= marks();
        return art;
      };
      const gripped = st.holds === i && !!Things.HELD[st.prop] && !sp.tako;
      let marked = null;
      const marks = () => {
        let art = '';
        if (sp.bill && (a.kind === 'open' || a.kind === 'paw')) return '';
        if (sp.tako) return cups(F.arms[i].cups, group([limb, ...hand], 9));
        const facing = toCam([f[6], f[7], f[8]]);
        if (a.kind === 'open' && facing > 0.35) {
          const t = -a.d;
          return Flat.lay(
            [...f.slice(0, 9), ...at(f, 0, 0, 0.28 * s)],
            ell(0.02 * s * S, -0.42 * s * S, 0.28 * s * S, 0.25 * s * S, sp.pad) +
              [
                [-0.4, 1.12],
                [0.03, 1.27],
                [0.47, 1.1],
              ]
                .map(([x, y]) => ell(x * s * S, -y * s * S, 0.1 * s * S, 0.12 * s * S, sp.pad))
                .join('') +
              ell(t * 0.76 * s * S, -0.7 * s * S, 0.09 * s * S, 0.1 * s * S, sp.pad)
          );
        }
        // What closes round a thing is drawn over the thing, further on.
        if (gripped || a.kind === 'clasp') return art;
        return digits(hand, TIP, TIP.line);
      };
      const onHand = sp.spots && group(hand),
        // No spot falls on the hand.
        spotsOn = (from, to) =>
          dabs(
            'arm',
            i,
            skin || group([part(beads, 0)]),
            ({ t, p, r }) => t >= from && t < to && onHand.at(...see(p).slice(0, 2)) > r * S * 0.6
          );
      const inHand = () => {
        if (st.holds !== i || !Things.HELD[st.prop]) return '';
        const h = Figure.lift(st.prop, s) * S,
          art = Things.HELD[st.prop](c, a.d, h, Figure.drop(s) * S),
          o = see(J.held.slice(9)),
          tall =
            {
              balloon: 370,
              lollipop: 170,
              trophy: 140,
              'gum-leaves': 225,
              phone: 130,
              tea: 150,
              magnifier: 155,
              megaphone: 150,
            }[st.prop] + h || 120,
          r = (Math.atan2(J.held[3], J.held[4]) * 180) / Math.PI,
          tip = [
            o[0] + Math.sin((r * Math.PI) / 180) * tall,
            o[1] - Math.cos((r * Math.PI) / 180) * tall,
          ],
          w = st.prop === 'megaphone' ? 210 : 80;
        all.push([
          Math.min(o[0], tip[0]) - w,
          Math.min(o[1], tip[1]) - 10,
          Math.max(o[0], tip[0]) + w,
          Math.max(o[1], tip[1]),
        ]);
        const thing =
          '<g transform="translate(' +
          n1(o[0]) +
          ' ' +
          n1(o[1]) +
          ') rotate(' +
          n1(r) +
          ')">' +
          art +
          '</g>';
        // The palm is behind what it holds and only the fingers come over. A phone lies in the palm, so there the whole hand is in front.
        return (
          thing +
          (sp.tako
            ? wraps(hand[0])
            : st.prop === 'phone'
              ? draw2([part(beads, 1)], true, false, undefined, false, 1.3 * s) + spotsOn(0.4, 1)
              : '') +
          (sp.tako ? '' : digits(hand, TIP, TIP.line, true))
        );
      };
      // The forearm is drawn a second time only where it passes in front of the face.
      // A thing held in front of the chest is in front of what is worn there too.
      const late = (held) =>
        collared && !atFace && !over && held && depth(J.held.slice(9)) > depth(J.chest.slice(9));
      let art,
        fore,
        last = '';
      if (m.fore[i]) {
        // Both halves of a bending arm end in the same round elbow, and their outlines lie under both.
        const elbow = see(a.elbow),
          at2 = beads.reduce(
            (best, q, j) =>
              j > n * 0.25 &&
              j < n * 0.8 &&
              Math.hypot(q[0] - elbow[0], q[1] - elbow[1]) <
                Math.hypot(beads[best][0] - elbow[0], beads[best][1] - elbow[1])
                ? j
                : best,
            n >> 1
          ),
          turn = (x) => '<g>' + m.fore[i]([beads[at2][0], beads[at2][1]]) + x + '</g>',
          low = [part(beads.slice(at2), 0), ...hand],
          past = spotsOn(at2 / n, 1) + inHand();
        upperArm = beads.slice(0, at2 + 1);
        art =
          turn(P(C.dark, solid(keep(group(low, 9)), C).edge)) +
          draw2([part(upperArm, 1)], false) +
          spotsOn(0, at2 / n);
        fore = () => turn(draw2([part(beads.slice(at2), 1)]) + past);
        art += turn(draw2([part(beads.slice(at2), 1)], true, false, 0) + past);
      } else {
        const held = inHand();
        art =
          draw2([part(beads, root)], true, true) +
          spotsOn(0, 1) +
          (atFace || late(held) ? '' : held);
        if (late(held)) last = held;
        if (!behind) laid.push(group([part(beads, 0), ...hand], 9));
        fore = () =>
          draw2([part(beads, root)], true, true, undefined, true) +
          spotsOn(turnAt + 0.08, 1) +
          held;
      }
      // What of this arm is nearer to us than cloth on the chest.
      const first =
          collared && !atFace
            ? beads.findIndex(
                (b) =>
                  b[3] > 0.34 &&
                  torsoOnly.at(b[0], b[1]) < 6 &&
                  b[4] + (b[2] / S) * 0.5 > trunk3(b[0], b[1])[0] + 0.2
              )
            : -1,
        ahead = first < 0 ? null : [part(beads.slice(Math.min(first, n - 1)), 0), ...hand],
        moves = !!(ahead && (m.arm[i] || m.fore[i]));
      const shoulder = see(a.shoulder),
        wrap = (x, name) =>
          joint(
            i ? 'armFarAngle' : 'armNearAngle',
            shoulder,
            m.arm[i] ? moved(m.arm[i](shoulder), x) : x,
            SIDE[i] + name + st.tag
          );
      // A hand behind the back that shows by no more than its edge would look like a wart, so that arm is left out.
      const shows =
        behind && !over
          ? Math.max(
              ...[...beads, ...hand.filter((q) => q.p).flatMap((q) => dist2(q).beads)].map(
                (b) => body.at(b[0], b[1]) + b[2]
              )
            )
          : 99;
      if (shows < 16)
        return { art: wrap('', '-arm'), back: '', over: false, z: depth(a.wrist), behind };
      return {
        art: wrap(art, '-arm'),
        fore: (atFace || (over && !!m.arm[i])) && wrap(fore(), '-forearm'),
        back: wrap(Flat.rimOf([part(upperArm, 0)], C), '-arm-outline'),
        over,
        z: depth(a.wrist),
        behind,
        ahead: moves ? null : ahead,
        moves,
        late: moves ? wrap(art, '-arm') : last && wrap(last, '-held'),
      };
    });

    // ── something in both hands ──
    let both = '';
    if (st.holds === 2 && Things.BOTH[st.prop]) {
      const f = J.both,
        e = J.span * S,
        o = see(f.slice(9));
      all.push([o[0] - e - 30, o[1] - 100, o[0] + e + 30, o[1] + 110]);
      both = Flat.lay(f, Things.BOTH[st.prop](c) + (st.board || ''));
      if (sp.tako) both += F.arms.map((a) => (a.hand[0].front ? wraps(a.hand[0]) : '')).join('');
      else
        both += F.arms
          .map((a) => (a.kind === 'clasp' ? digits(a.hand, TIP, TIP.line, true) : ''))
          .join('');
    }

    // ── clothes ──
    const w = st.wear;
    let neck = '',
      onHead = '',
      pastHead = '',
      cape = '',
      napeArt = '';
    if (['scarf', 'bandana', 'bow-tie', 'cape'].includes(w)) {
      const near = arms.flatMap((a) => a.ahead || []),
        cover = near.length ? group(near, 9) : null,
        q = Things.neckwear(sp, J, F, st, c, cover, headG, C.dark);
      neck = q.art;
      cape = q.cape;
      napeArt = q.rear;
      for (const e of q.boxes) all.push([e[0] - 8, e[1] - 8, e[2] + 8, e[3] + 8]);
    }
    if (w === 'glasses' || w === 'sunglasses')
      onHead = Things.glasses(sp, J, face, c, w === 'sunglasses');
    if (Things.HATS[w]) {
      onHead = Things.HATS[w](sp, J, c);
      const q = see(at(Things.crown(sp, J), 0, 0, 0)),
        up = { 'party-hat': 185, beanie: 155, cap: 125, graduate: 100 }[w];
      all.push([q[0] - 60, q[1] - up, q[0] + 60, q[1]]);
    }
    if (w === 'headphones' || sp.tako) {
      const o = see(at(J.head, 0, 0, 0)),
        r = sp.a * S;
      const set = sp.tako
        ? Things.headset(sp, J, face, c, true)
        : Things.headphones(sp, J, face, c);
      onHead = set.art + onHead;
      pastHead = set.back;
      all.push([o[0] - r - 34, o[1] - r - 26, o[0] + r + 34, o[1]]);
    }

    // ── one on top of the other ──
    const nape = see(J.nape),
      headed = (art, name) =>
        joint(
          'headTilt',
          nape,
          moved(m.head && m.head(nape), moved(m.headMove, art)),
          name + st.tag
        ),
      under = arms.map((a) => a.behind && !a.over),
      drop = sp.ears.kind === 'drop',
      ears = earArt.map((e, i) => layer(SIDE[i] + '-ear', st.tag, e)),
      order = arms[0].z <= arms[1].z ? [0, 1] : [1, 0];
    let art = tailArt;
    if (cape && m.cape) {
      const p = see(at(J.chest, 0, 0.35, -0.4));
      art +=
        '<g transform="translate(' +
        n1(p[0]) +
        ' ' +
        n1(p[1]) +
        ')"><g>' +
        m.cape +
        '<g transform="translate(' +
        n1(-p[0]) +
        ' ' +
        n1(-p[1]) +
        ')">' +
        cape +
        '</g></g></g>';
    } else art += layer('cape', st.tag, cape);
    for (const i of [0, 1]) if (F.legs[i]?.behind) art += legArt[i];
    for (const i of order) if (under[i]) art += arms[i].art;
    const resting = (list) =>
      list
        .sort((a, b) => a.z - b.z)
        .map((q) => q.a)
        .join('');
    art += layer('back-arms', st.tag, resting(skirt.filter((q) => !q.front)));
    for (const i of [0, 1]) art += legBack[i] + (under[i] ? '' : arms[i].back);
    art += layer('neckwear-back', st.tag, napeArt) + layer('body', st.tag, bodyArt);
    art += layer('front-arms', st.tag, resting(skirt.filter((q) => q.front)));
    for (const i of [0, 1]) if (F.legs[i] && !F.legs[i].behind) art += legArt[i];
    art += cast;
    // Ears stand behind the head. One that hangs down is in front, unless the head has turned it away.
    const away = F.ears.map((e) => !drop || toCam(dir(J.head, e.d, 0, 0)) < -0.13);
    if (away.includes(true)) art += headed(ears.filter((_, i) => away[i]).join(''), 'ears');
    for (const i of order)
      if (!under[i] && !arms[i].moves && (!arms[i].over || arms[i].fore)) art += arms[i].art;
    // Cloth lies over the shoulders. An arm that comes across in front of the cloth is left out of the cloth, or drawn after when it moves.
    art += layer('neckwear', st.tag, neck);
    for (const i of order) if (neck && !under[i]) art += arms[i].late || '';
    both = layer('held', st.tag, both);
    if (both && J.both[10] < J.chest[10] - 1.4) art += both;
    art += headed(
      pastHead +
        headArt +
        ears.filter((_, i) => !away[i]).join('') +
        layer('headwear', st.tag, onHead),
      'head'
    );
    for (const i of order) if (arms[i].over) art += arms[i].fore || arms[i].art;
    if (both && !(J.both[10] < J.chest[10] - 1.4)) art += both;
    const box = all.reduce((a, b) => [
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[2], b[2]),
      Math.max(a[3], b[3]),
    ]);
    const upper = (y) =>
      all
        .filter((b) => b[1] < y)
        .reduce(
          (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2])],
          [1e9, 1e9, -1e9]
        );
    return {
      art,
      box: [box[0] - 8, box[1] - 8, box[2] + 8, box[3] + 12],
      head: hc,
      headBox: Page.join(headG.box, earBox),
      upper,
    };
  }
  return { figure, layer, colours, inBrand, g, ell, joint, HEART, STAR, MOUTH, mouthOf };
})();

// ── the same animal, sculpted ────────────────────────────────────────────────
// The shapes come from the list the drawing uses. Marks are painted on, so they bend with the head.
const Clay = (() => {
  const { frame, aim, at, dir, into, unit, cross, hyp, clamp01, step01, WORLD } = Sculpt,
    lin = Studio.lin,
    RAD = Math.PI / 180;
  const tint = (mt, c, a) => {
    mt.r += (c[0] - mt.r) * a;
    mt.g += (c[1] - mt.g) * a;
    mt.b += (c[2] - mt.b) * a;
  };
  /** Points along a path of M, L, Q and T with y down, for cutting and extruding. */
  function flatten(d, per = 9) {
    const out = [];
    let x = 0,
      y = 0,
      cx = 0,
      cy = 0;
    for (const [, c, a] of d.matchAll(/([MLQCTZ])([^MLQCTZ]*)/g)) {
      const q = (a.match(/-?\d*\.?\d+/g) || []).map(Number),
        n = { M: 2, L: 2, Q: 4, C: 6, T: 2, Z: 0 }[c];
      for (let i = 0; n && i + n <= q.length; i += n) {
        const e = q.slice(i, i + n),
          px = x,
          py = y;
        if (c === 'M' || c === 'L') out.push([(x = e[0]), (y = e[1])]);
        else if (c === 'C') {
          for (let j = 1; j <= per; j++) {
            const t = j / per,
              s = 1 - t;
            out.push([
              s * s * s * px + 3 * s * s * t * e[0] + 3 * s * t * t * e[2] + t * t * t * e[4],
              s * s * s * py + 3 * s * s * t * e[1] + 3 * s * t * t * e[3] + t * t * t * e[5],
            ]);
          }
          x = e[4];
          y = e[5];
        } else {
          cx = c === 'T' ? 2 * x - cx : e[0];
          cy = c === 'T' ? 2 * y - cy : e[1];
          x = e[n - 2];
          y = e[n - 1];
          for (let j = 1; j <= per; j++) {
            const t = j / per,
              s = 1 - t;
            out.push([
              s * s * px + 2 * s * t * cx + t * t * x,
              s * s * py + 2 * s * t * cy + t * t * y,
            ]);
          }
        }
      }
    }
    const [f, l] = [out[0], out[out.length - 1]];
    if (/Z/.test(d) && Math.hypot(f[0] - l[0], f[1] - l[1]) < 0.5) out.pop();
    return out;
  }
  // ── marks on the face, as distances on a sheet laid over the front of it ─────
  const SHEETS = new Map(),
    HALF = 3.6,
    GRID = 144;
  function sheetOf(sp) {
    const key = sp.name;
    if (SHEETS.has(key)) return SHEETS.get(key);
    const list = [],
      M = {
        blob: (id, col, pts) =>
          list.push({
            col,
            poly: flatten(Trace.through(pts.map(([x, y, z]) => [x * 100, -y * 100, z])), 6).map(
              ([x, y]) => [x / 100, -y / 100]
            ),
          }),
        both: (id, col, pts) =>
          [-1, 1].map((d) =>
            M.blob(
              id,
              col,
              pts.map(([x, y, z]) => [x * d, y, z])
            )
          ),
        dots: (col, dots) => (
          list.push({
            col,
            dots: dots.flatMap(([x, y, r, h]) =>
              (x ? [-1, 1] : [1]).map((d) => [x * d, y, r, h || r])
            ),
          }),
          []
        ),
        spots: (dots) => (
          list.push({ col: 'light', dots: dots.map(([x, y, r]) => [x, y, r, r]) }), []
        ),
      };
    sp.marks(M);
    for (const e of list) {
      if (e.dots) continue;
      const V = (e.v = new Float32Array(GRID * GRID));
      for (let j = 0; j < GRID; j++)
        for (let i = 0; i < GRID; i++) {
          const x = (i / (GRID - 1)) * 2 * HALF - HALF,
            y = (j / (GRID - 1)) * 2 * HALF - HALF;
          let d = 9;
          {
            let s = 1;
            for (let p = 0, q = e.poly.length - 1; p < e.poly.length; q = p++) {
              const [x0, y0] = e.poly[p],
                [x1, y1] = e.poly[q],
                ex = x1 - x0,
                ey = y1 - y0,
                wx = x - x0,
                wy = y - y0,
                t = clamp01((wx * ex + wy * ey) / (ex * ex + ey * ey || 1)),
                c1 = y >= y0,
                c2 = y < y1,
                c3 = ex * wy > ey * wx;
              d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
              if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
            }
            d *= s;
          }
          V[j * GRID + i] = d;
        }
    }
    SHEETS.set(key, list);
    return list;
  }
  function readSheet(V, x, y) {
    const u = ((x + HALF) / (2 * HALF)) * (GRID - 1),
      v = ((y + HALF) / (2 * HALF)) * (GRID - 1);
    if (u < 0 || v < 0 || u >= GRID - 1 || v >= GRID - 1) return 9;
    const i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      q = j * GRID + i;
    return (
      (V[q] * (1 - a) + V[q + 1] * a) * (1 - b) + (V[q + GRID] * (1 - a) + V[q + GRID + 1] * a) * b
    );
  }

  function build(J, st, c) {
    const { sp } = J,
      F = Figure.build(J, st.prop !== 'none' ? st.prop : ''),
      m = Sculpt.model(),
      mats = [];
    const mat = (col, o = {}) => (
        mats.push({ c: lin(col), soft: 0.45, spec: 0.8, ...o }), mats.length - 1
      ),
      gloss = (col, o = {}) => mat(col, { soft: 0.2, spec: 1.05, fill: 0.08, ...o });
    const FUR = {
      soft: sp.tako ? 0.52 : 0.66,
      spec: sp.tako ? 1 : sp.whiskers ? 0.75 : 0.42,
      skin: 1,
      fill: sp.whiskers ? 0.05 : 0,
    };
    const put = (e, mt, k) => {
      if (e.t === 'E') m.ellipsoid(e.f, mt, e.r, { k: k ?? e.k });
      else m.tube(WORLD, mt, e.p, { k: k ?? e.k, k1: e.k1 });
    };
    const face = Flat.faceOf(sp, J),
      H = J.head;
    let eyeList = [];
    // The bare skull on its own, for feeling where the skin is without a hand or a curl in the way.
    const bone = Sculpt.model();
    /** How far a bit of the face looks at the viewer, 0 to 1. What lies on the skin sinks in as it turns edge on, or it would hang off the outline. */
    const facing = (n) =>
      st.whole
        ? 1
        : step01(
            0.02,
            0.42,
            st.cam ? n[0] * st.cam.D[0] + n[1] * st.cam.D[1] + n[2] * st.cam.D[2] : 1
          );
    const grow = (f, mt, r, o) => {
      bone.ellipsoid(f, 0, r, o);
      return m.ellipsoid(f, mt, r, o);
    };
    /** How high the bare skin stands over (x, y) of a frame that looks out of the face. */
    const over = (f, x, y, z = 0.6) =>
      Sculpt.probe(bone, (away) => {
        // Past the edge of the head there is no skin to find, and the search would run off without end.
        const deep = z - 1.6;
        for (let n = 0; n < 24; n++) {
          const d = away(...at(f, x, y, z));
          if (Math.abs(d) < 0.004) break;
          z = Math.max(deep, z - d);
        }
        return z;
      });
    // Below the mouth the search starts in front of the jaw, which is not there while the mouth is shut.
    let jawZ = -9;
    const skin = (x, y) => over(H, x, y, Math.max(face.z(x, y), y < sp.mouth.y ? jawZ : -9) + 0.2);

    // ── coats ──
    const belly = lin(sp.belly),
      spotC = sp.spots && lin(sp.spots.c),
      [p0, p1, p2] = J.back,
      fw = dir(J.pelvis, 0, 0, 1),
      fw2 = dir(J.chest, 0, 0, 1);
    const patch = Array.from({ length: 17 }, (_, i) => {
      const a = [
          Rig.add(p0, fw, sp.rp * 0.52),
          Rig.add(p1, Rig.mid(fw, fw2), sp.rb * 0.56),
          Rig.add(p2, fw2, sp.rc * 0.5),
        ],
        t = i / 16,
        s = 1 - t,
        r = [sp.rp * 0.72, sp.rb * 0.7, sp.rc * 0.66];
      return [0, 1, 2]
        .map((k) => s * s * a[0][k] + 2 * s * t * a[1][k] + t * t * a[2][k])
        .concat(s * s * r[0] + 2 * s * t * r[1] + t * t * r[2]);
    });
    const onBelly = (x, y, z) => {
      let d = 9;
      for (let i = 1; i < patch.length; i++) {
        const a = patch[i - 1],
          b = patch[i],
          e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          t = clamp01(
            ((x - a[0]) * e[0] + (y - a[1]) * e[1] + (z - a[2]) * e[2]) /
              (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1)
          );
        d = Math.min(
          d,
          hyp(x - a[0] - e[0] * t, y - a[1] - e[1] * t, z - a[2] - e[2] * t) -
            a[3] -
            (b[3] - a[3]) * t
        );
      }
      return d;
    };
    // The pale belly is one egg, painted on whatever is there: it runs over the soft fold where a thigh begins and stops
    // where the thigh stands clear of the trunk, so no leg cuts it off in a straight line and none carries a piece of it.
    const girth = Flat.beads(F.torso[0].p, 4).map((b) => b[5]),
      bib = (x, y, z, mt, foot) => {
        const d = onBelly(x, y, z);
        if (d > 0.03 + foot) return;
        const out = girth.reduce(
          (e, b) => Math.min(e, hyp(x - b[0], y - b[1], z - b[2]) - b[3]),
          9
        );
        tint(mt, belly, (1 - step01(-0.03 - foot, 0.03 + foot, d)) * (1 - step01(0.16, 0.34, out)));
      };
    const marks = Figure.dapple(J, F)
      .filter((q) => q.on !== 'body' || onBelly(...q.p) > q.r + 0.05)
      .map((q) => {
        const u = unit(cross(q.n, [0.3, 1, 0.2]));
        return { ...q, u, v: cross(q.n, u) };
      });
    const toward = st.cam ? st.cam.D : [0, 0, 1];
    // A spot seen edge on would be a bright sliver along the outline, so it fades as it turns away.
    // Each part carries its own, or an arm that hangs beside the body would take on the spots of both.
    const [onTrunk, onTail, onHead, ...onArm] = [
      ['body', 'leg'],
      ['tail'],
      ['head'],
      ['arm', 0],
      ['arm', 1],
    ].map(([a, b]) =>
      marks.filter((q) => (q.on === a && (a !== 'arm' || q.i === b)) || q.on === b)
    );
    const dotted = (list, x, y, z, nx, ny, nz, mt, foot) => {
      const face = st.whole
        ? 1
        : step01(0.16, 0.42, Math.abs(nx * toward[0] + ny * toward[1] + nz * toward[2]));
      if (face <= 0) return;
      for (const q of list) {
        const a = x - q.p[0],
          b = y - q.p[1],
          e = z - q.p[2];
        if (a * a + b * b + e * e > 0.4) continue;
        // Measured along the skin, so a spot is whole even where the fur swells above the shape it was placed on.
        const h = a * q.u[0] + b * q.u[1] + e * q.u[2],
          w = a * q.v[0] + b * q.v[1] + e * q.v[2],
          d = Math.sqrt(h * h + w * w) - Figure.blot(q.r, Math.atan2(w, h), q.turn);
        if (d < 0.02 + foot && nx * q.n[0] + ny * q.n[1] + nz * q.n[2] > 0.3)
          tint(mt, spotC, face * (1 - step01(-0.015 - foot, 0.015 + foot, d)));
      }
    };
    const warm = sp.rufous && lin(sp.rufous),
      shoulder = at(J.chest, 0, 0.35, -0.3);
    const redden = (x, y, z, mt) =>
      tint(
        mt,
        warm,
        0.75 *
          (1 -
            step01(
              sp.rc * 0.8,
              sp.rc * 1.75,
              hyp(x - shoulder[0], (y - shoulder[1]) * 1.25, z - shoulder[2])
            ))
      );
    // A dark foot runs softly up the leg and fades out where it meets the body. Both are painted from the one measure.
    let sock = null;
    const pawC = lin(sp.paw || sp.fur), tipC = sp.primary ? lin(sp.primary) : pawC;
    const furBody = mat(sp.fur, {
      ...FUR,
      paint(x, y, z, nx, ny, nz, mt, foot) {
        if (sock) tint(mt, pawC, sock(x, y, z));
        if (sp.spots) dotted(onTrunk, x, y, z, nx, ny, nz, mt, foot);
        if (warm) redden(x, y, z, mt);
        if (!sp.tako) bib(x, y, z, mt, foot);
      },
    });
    const plain = (list) =>
        mat(sp.fur, {
          ...FUR,
          paint:
            sp.spots || warm
              ? (x, y, z, nx, ny, nz, mt, foot) => {
                  if (sp.spots) dotted(list, x, y, z, nx, ny, nz, mt, foot);
                  if (warm) redden(x, y, z, mt);
                }
              : null,
        }),
      fur = plain(onTail);
    const pad = mat(sp.pad, { soft: 0.42, spec: 0.7, skin: 1 });
    /** Fur that is dark all over the hand and fades out up the arm. */
    const sleeve = (a) => {
      if (!sp.paw) return sp.spots ? plain(onArm[a.d > 0 ? 1 : 0]) : fur;
      const o = a.wrist,
        v = unit(Rig.add(a.elbow, o, -1)),
        mid = at(a.hand, 0, 0.5 * sp.hand, 0.1),
        R = sp.hand;
      return mat(sp.fur, {
        ...FUR,
        paint(x, y, z, nx, ny, nz, mt) {
          if (warm) redden(x, y, z, mt);
          tint(
            mt,
            tipC,
            1 -
              Math.min(
                step01(0.1, 0.95, (x - o[0]) * v[0] + (y - o[1]) * v[1] + (z - o[2]) * v[2]),
                step01(1.05 * R, 1.6 * R, hyp(x - mid[0], y - mid[1], z - mid[2]))
              )
          );
        },
      });
    };

    // ── body ──
    // Curls: soft tufts of wool in three sizes, a few large ones first and small ones in the gaps, so that no two sit closer than
    // their sizes allow. One size everywhere looks like a cauliflower.
    const pack = (spots, gap) => {
      const grid = new Map(),
        cell = gap * 1.36,
        out = [];
      [
        [1.36, 0.1],
        [1.04, 0.3],
        [0.78, 1],
      ].forEach(([s, share]) => {
        for (let n = 0; n < spots.length * share; n++) {
          const q = spots[n],
            [i, j, k] = [0, 1, 2].map((e) => Math.floor(q[e] / cell));
          let free = true;
          for (let a = -1; a < 2 && free; a++)
            for (let b = -1; b < 2 && free; b++)
              for (let c0 = -1; c0 < 2 && free; c0++)
                for (const o of grid.get(i + a + ',' + (j + b) + ',' + (k + c0)) || [])
                  if (
                    (o[0] - q[0]) ** 2 + (o[1] - q[1]) ** 2 + (o[2] - q[2]) ** 2 <
                    (gap * (o[3] + s) * 0.5) ** 2
                  ) {
                    free = false;
                    break;
                  }
          if (!free) continue;
          const key = i + ',' + j + ',' + k,
            it = [q[0], q[1], q[2], s, q[3]];
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(it);
          out.push(it);
        }
      });
      return out;
    };
    const curls = (mt, spots, gap, r, k) =>
      pack(spots, gap).forEach((q, i) => {
        // A large tuft is wide, not tall: it goes in deeper, so the outline of a limb stays a limb.
        const e = r * (0.25 + 0.75 * q[3]),
          o = Rig.add(q, q[4], (r - e) * 0.72);
        m.ellipsoid(
          frame(WORLD, o[0], o[1], o[2], i * 137.5, i * 61, 0),
          mt,
          [e * 1.14, e * 0.92, e],
          { k }
        );
      });
    // Shuffled the same way every time, so the wool has no rows in it and a picture drawn twice is the same picture.
    const mixedUp = (list) => {
      let seed = 7;
      for (let i = list.length - 1; i > 0; i--) {
        seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
        const j = (seed >>> 8) % (i + 1);
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    };
    /** Where curls could go round a run of rounds, from one share of its length to another. */
    const fleece = (p, from, to, gap = 0.42, r = 0.3, bare = null) => {
      const spots = [];
      let n = 0;
      for (let i = 0; i < p.length - 1; i++)
        for (let u = 0; u < 1; u += 0.2) {
          const t = (i + u) / (p.length - 1);
          if (t < from || t > to) continue;
          const q = p[i].map((v, k) => v + (p[i + 1][k] - v) * u),
            v = unit(Rig.add(p[i + 1], p[i], -1)),
            s = unit(cross(v, [0.2, 0.3, 1])),
            w = cross(s, v),
            many = Math.max(6, Math.round((q[3] * 6.28) / (gap * 0.36)));
          for (let j = 0; j < many; j++) {
            const a = (j / many) * 6.2832 + n * 2.39996,
              out = [0, 1, 2].map((k) => s[k] * Math.cos(a) + w[k] * Math.sin(a));
            spots.push({ q: [0, 1, 2].map((k) => q[k] + out[k] * q[3]), out, r, bare });
          }
          n++;
        }
      return spots;
    };
    /** The coat goes on last, felt for on the finished skin, so no curl sinks where a limb grows out of the body. */
    const wool = (mt, spots, gap, r, sink = r * 0.5, on = m) => {
      const laid = Sculpt.probe(on, (away) =>
        spots.flatMap(({ q, out, bare }) => {
          let d = away(...q);
          if (d < -0.4) return []; // well inside another part, which has curls of its own
          for (let n = 0; n < 4 && Math.abs(d) > 0.02; n++) {
            q = Rig.add(q, out, -d);
            d = away(...q);
          }
          if (Math.abs(d) > 0.08 || (bare && bare(...q) < r * 0.8)) return [];
          return [[...Rig.add(q, out, -sink), out]];
        })
      );
      curls(mt, mixedUp(laid), gap, r, 0.12);
    };
    const beads3 = (e) => Flat.beads(e.p, 4).map((b) => b[5]);
    const paws = [];
    coat();
    headed();
    const kit = { m, mat, gloss, J, F, sp, st, c, face, paws, trunk: beads3(F.torso[0]) };
    if (st.holds === 2) Kit.both(kit);
    else if (st.holds >= 0) Kit.held(kit);
    Kit.wear(kit, eyeList);
    if (st.accent && st.accent !== 'none')
      Kit.marks(
        kit,
        Marks.list(
          sp,
          st.accent,
          st.tones || c,
          (x, y) => {
            const h = st.cam.see(J.head.slice(9)),
              q = st.cam.see(at(J.head, x, y, 0));
            return [(q[0] - h[0]) * st.cam.m, q[1] - h[1]];
          },
          st.wear
        )
      );
    // The marks round the head keep facing the viewer, whichever way the figure turns.
    return {
      m,
      mats,
      F,
      eyes: eyeList,
      parts: st.whole && st.accent && st.accent !== 'none' ? [{ at: J.head.slice(9) }] : [],
    };

    /** A leg folded right up is a run of rounds, like the trunk: a fat tube bent that far has a crack along the fold. */
    function bent(e, mt) {
      const [a, b, c] = e.p,
        u = Rig.add(a, b, -1),
        w = Rig.add(c, b, -1);
      if (u[0] * w[0] + u[1] * w[1] + u[2] * w[2] < 0.1 * hyp(...u) * hyp(...w)) return put(e, mt);
      const N = 9;
      for (let i = 0; i <= N; i++) {
        const t = i / N,
          [x, y, z, r] = a.map(
            (v, j) => (1 - t) * (1 - t) * v + 2 * t * (1 - t) * b[j] + t * t * c[j]
          ),
          k = 0.5 - 0.34 * t,
          q = r - k * 0.1;
        m.ellipsoid(frame(WORLD, x, y, z), mt, [q, q, q], { k });
      }
    }
    /** Body, legs, arms and tail are one solid, so they grow out of each other. */
    function coat() {
      m.solid(0.5);
      // The trunk is a run of rounds set close together: a single fat tube would crease where it bends.
      const run = Flat.beads(F.torso[0].p, 4).map((b) => b[5]);
      run.forEach(([x, y, z, r], i) => {
        if (i % 2 === 0 || i === run.length - 1)
          m.ellipsoid(frame(WORLD, x, y, z), furBody, [r - 0.05, r - 0.05, r - 0.05], {
            k: i ? 0.45 : 0,
          });
      });
      const onBody = [],
        onLimbs = [];
      // No curl grows through a hand that rests there.
      const palms = J.arms.map((a) => at(a.hand, 0, 0.56 * sp.hand, 0)),
        offHands = (x, y, z) =>
          Math.min(...palms.map((q) => hyp(x - q[0], y - q[1], z - q[2]))) - 0.72 * sp.hand;
      if (sp.curl) {
        const b = beads3(F.torso[0]),
          v = unit(Rig.add(b[0], b[1], -1)),
          under = [0.85, 0.6, 0.3].map((t) => [
            ...Rig.add(b[0], v, b[0][3] * t),
            b[0][3] * Math.sqrt(1 - t * t),
          ]);
        onBody.push(
          ...fleece([...under, ...b], 0.02, 0.98, 0.46, 0.34, (x, y, z) =>
            Math.min(onBelly(x, y, z), offHands(x, y, z))
          )
        );
      }
      const apart = [],
        pads = [],
        // Where a heel is drawn up against the body or the tail, the two coats run together.
        trunk = [...beads3(F.torso[0]), ...(J.tail ? J.tail.slice(0, 5) : [])],
        beside = (x, y, z) =>
          trunk.reduce((d, b) => Math.min(d, hyp(x - b[0], y - b[1], z - b[2]) - b[3]), 9),
        offTummy = (x, y, z) => (beside(x, y, z) > 0.3 ? 9 : onBelly(x, y, z)),
        // Pads rise out of the skin as they turn to the viewer. Under a planted foot or on a hand seen edge on they
        // would only be a pink rim.
        cushion = (f, r, way, from = 0.04) => {
          const n = dir(f, 0, way < 0 ? -1 : 0, way < 0 ? 0 : 1),
            // Seen from every side at once, only what stands on the ground is out of sight.
            sunk = st.whole
              ? n[1] < -0.7
                ? 0.3
                : 0.02
              : 0.3 *
                (1 -
                  step01(
                    from,
                    from + 0.28,
                    n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2]
                  ));
          if (sunk < 0.3) pads.push([[...f.slice(0, 9), ...Rig.add(f.slice(9), n, -sunk)], r]);
        },
        low = -Rig.ANKLE * sp.foot.h,
        // An octopus has no feet, and no legs to put them on.
        tread = sp.feet || { back: 0, step: [0, 0], toes: [0, [0, 0]] },
        long = tread.toes[1][1] + tread.back,
        wide = tread.sock ?? tread.step[0] * 1.35,
        feet = F.legs.map((g) => ({
          heel: at(g.foot, 0, 0, -tread.back),
          way: dir(g.foot, 0, 0, long),
        })),
        shank = mat(sp.fur, {
          ...FUR,
          paint(x, y, z, nx, ny, nz, mt, foot) {
            if (sock) tint(mt, pawC, sock(x, y, z));
            if (sp.spots) dotted(onTrunk, x, y, z, nx, ny, nz, mt, foot);
            if (!sp.curl) bib(x, y, z, mt, foot);
          },
        });
      if (sp.paw)
        sock = (x, y, z) => {
          let d = 9;
          for (const { heel: a, way: e } of feet) {
            const t = clamp01(
              ((x - a[0]) * e[0] + (y - a[1]) * e[1] + (z - a[2]) * e[2]) / (long * long)
            );
            d = Math.min(d, hyp(x - a[0] - e[0] * t, y - a[1] - e[1] * t, z - a[2] - e[2] * t));
          }
          return d > wide + 0.7
            ? 0
            : (1 - step01(wide * 0.92, wide + 0.7, d)) * step01(0.12, 0.6, beside(x, y, z));
        };
      F.legs.forEach((g, i) => {
        bent(g.limb, shank);
        if (sp.curl) {
          // The wool ends in a cuff round the ankle, as on a groomed poodle, so the paw below stays smooth and round.
          const above = (x, y, z) => into(g.foot, [x, y, z])[1] - low - tread.step[1] * 1.75;
          onLimbs.push(
            ...fleece(beads3(g.limb), 0.3, 1, 0.42, 0.3, (x, y, z) =>
              Math.min(offTummy(x, y, z), above(x, y, z))
            )
          );
          const e = Figure.shin(sp, g),
            v = unit(Rig.add(g.knee, e, -1)),
            s = unit(cross(v, [0.2, 0.3, 1])),
            w = cross(s, v);
          for (let j = 0; j < 18; j++) {
            const a = (j / 9) * 6.2832 + (j > 8 ? 0.35 : 0),
              q = Rig.add(
                Rig.add(Rig.add(e, v, j > 8 ? 0.42 : 0.12), s, Math.cos(a) * sp.leg.r[2] * 0.98),
                w,
                Math.sin(a) * sp.leg.r[2] * 0.98
              );
            m.ellipsoid(frame(WORLD, ...q), shank, [0.3, 0.27, 0.3], { k: 0.12 });
          }
        }
        for (const e of g.pad) put(e, shank);
        Figure.soles(sp, g.d).forEach(([x, z, rx, rz], n) =>
          cushion(frame(g.foot, x, low + (n ? 0.05 : -0.02), z), [rx, 0.13, rz], -1, 0.2)
        );
      });
      F.arms.forEach((a, i) => {
        const J0 = J.arms[i],
          s = sleeve(J0);
        paws[i] = s;
        // A hand laid on the body or on the other arm keeps its own edge, or the two would melt into one lump.
        const at0 = !sp.tako && Rig.ARM[J0.name]?.at,
          laid = at0 && J0.kind === 'paw';
        put(
          ['fold', 'chin', 'heart', 'chest'].includes(at0)
            ? { ...a.limb, k: 0.24, k1: 0.03 }
            : a.limb,
          s
        );
        if (sp.curl)
          onLimbs.push(
            ...fleece(beads3(a.limb), 0.2, 0.9, 0.42, 0.3, (x, y, z) =>
              Math.min(offTummy(x, y, z), offHands(x, y, z))
            )
          );
        if (laid) apart.push([a, s]);
        else for (const e of a.hand) put(e, s);
        if (sp.tako || sp.bill) return;
        const f = J0.hand,
          h = sp.hand;
        // A soft pad in the palm and a bean on the end of every finger and the thumb.
        if (J0.kind === 'open' || J0.kind === 'paw') {
          const open = J0.kind === 'open';
          cushion(
            frame(f, 0.02 * h, 0.47 * h, (open ? 0.25 : 0.31) * h),
            [0.3 * h, 0.27 * h, 0.1 * h],
            1
          );
          for (const e of a.hand.slice(1)) {
            const p = into(f, e.p[2]);
            cushion(
              frame(f, p[0], p[1], p[2] + e.p[2][3] * 0.86),
              [0.115 * h, 0.135 * h, 0.07 * h],
              1
            );
          }
        }
      });
      if (F.plume) {
        const dark = mat(sp.crown.fur, FUR);
        put(F.throat, dark, 0.1);
        for (const feather of F.plume) put(feather, dark);
      }
      if (F.tail) {
        const dark = sp.paw && lin(sp.dark),
          end = J.tail[J.tail.length - 1],
          t =
            dark && sp.tail.kind !== 'plume'
              ? mat(sp.fur, {
                  ...FUR,
                  paint(x, y, z, nx, ny, nz, mt) {
                    tint(
                      mt,
                      dark,
                      0.8 * (1 - step01(0.3, 2.6, hyp(x - end[0], y - end[1], z - end[2])))
                    );
                  },
                })
              : fur;
        put(F.tail, t);
        if (sp.curl) onLimbs.push(...fleece(J.tail, 0.1, 1.1));
      }
      if (onBody.length) {
        wool(furBody, onBody, 0.46, 0.34);
        wool(fur, onLimbs, 0.42, 0.3);
      }
      for (const [a, s] of apart) {
        m.solid(0.1);
        put(a.limb, s, 0.12);
        for (const e of a.hand) put(e, s);
      }
      for (const q of F.skirt || []) put(q.p, furBody, 0.42);
      if (F.skirt) {
        m.solid(0);
        const cup = ({ p, v, n, r }) => m.ellipsoid(aim(p, v, n), pad, [r, r, r * 0.55]);
        for (const q of F.skirt)
          Figure.suckers(
            Flat.beads(q.p.p, 6).map((e) => e[5]),
            0.36,
            0.97
          ).forEach(cup);
        for (const a of F.arms) a.cups.forEach(cup);
      }
      if (pads.length) {
        m.solid(0.03);
        for (const [f, r] of pads) m.ellipsoid(f, pad, r);
      }
    }

    function headed() {
      const sheet = sheetOf(sp).map((e) => ({
          v: e.v,
          dots: e.dots?.map(([x, y, r, h]) => [x, y, face.z(x, y), r, h]),
          c: lin(e.col === 'light' ? sp.light : e.col),
        })),
        bl = sp.blush,
        blushC = lin(bl.c),
        strong = sp.tako ? 0.9 : 0.62 + 0.33 * (st.mood.blush || 0),
        // On a coat of any colour the blush needs a clean edge, or it turns to mud.
        [b0, b1] = sp.tako ? [0.58, 1.04] : [0.35, 1.05];
      const open = !sp.bill && !st.hush && Draw.mouthOf(sp, st.mouth).open,
        [, jy, jz, , jb, jk] = sp.skull[sp.skull.length - 1],
        deep = open ? (Math.max(...flatten(open).map((q) => q[1])) * sp.mouth.w * 0.9) / 33 : 0,
        dropped = open && !sp.tako && sp.mouth.y - deep < jy - jb + 0.2,
        // A muzzle patch stretches with the jaw, or a yawn would show a chin of another colour.
        give = dropped ? Math.min(1, (sp.mouth.y - jy + jb) / (deep * 1.24)) : 1;
      const skinHead = mat(sp.crown?.fur || sp.fur, {
        ...FUR,
        paint(x, y, z, nx, ny, nz, mt, foot) {
          const q = into(H, [x, y, z]);
          if (sp.spots && q[2] < 0.6) dotted(onHead, x, y, z, nx, ny, nz, mt, foot);
          if (q[2] < -0.9) return;
          // Marks close up as they run round the side of the head.
          const near = q[2] < 0.7 ? (0.7 - q[2]) * 0.55 : 0,
            e = 0.02 + foot;
          // They fade as they reach the back of it.
          const wrap = step01(-0.85, 0.35, q[2]);
          for (const s of sheet) {
            if (s.dots) {
              for (const [a, b, c, r, h] of s.dots) {
                const d =
                  (hyp((q[0] - a) / r, (q[1] - b) / h, (q[2] - c) / r) - 1) * Math.min(r, h);
                if (d < e) tint(mt, s.c, 1 - step01(-e, e, d));
              }
              continue;
            }
            const d =
              readSheet(
                s.v,
                q[0],
                q[1] < sp.mouth.y ? sp.mouth.y + (q[1] - sp.mouth.y) * give : q[1]
              ) +
              near * 0.4;
            if (d < e) tint(mt, s.c, wrap * (1 - step01(-e, e, d)));
          }
          const a = Math.abs(q[0]) - bl.x,
            b = q[1] - bl.y;
          if (q[2] > 0)
            tint(mt, blushC, strong * (1 - step01(b0, b1, Math.hypot(a / 0.62, b / 0.36))));
        },
      });
      m.solid(0.5);
      // Ears that grow out of the head come first and the skull closes over their roots, so the lining ends in the
      // fold of the ear and never cuts a window into the head. An ear that hangs is a solid of its own, further down.
      const rooted = F.ears.length && sp.ears.kind !== 'drop';
      if (rooted) ears(skinHead);
      F.skull.forEach((e, i) => {
        bone.ellipsoid(e.f, 0, e.r, { k: i ? 0.55 : 0 });
        m.ellipsoid(e.f, skinHead, e.r, { k: i ? 0.55 : rooted ? 0.18 : 0 });
      });
      for (const e of F.locks) if (!e.cheek) put(e, skinHead, e.lock ? 0.2 : sp.curl ? 0.12 : e.k);
      if (sp.cheeks) ruff(skinHead);
      if (sp.curl) {
        // Small curls all over the crown and the back of the head.
        const top = [];
        for (const [x, y, z, s] of [
          [-1.55, 1.75, 0.35, 0.86],
          [-0.85, 2.5, 0.35, 0.92],
          [0.05, 2.78, 0.45, 0.98],
          [0.95, 2.48, 0.35, 0.9],
          [1.6, 1.72, 0.3, 0.84],
          [-0.5, 1.95, 1.35, 0.8],
          [0.55, 1.92, 1.38, 0.82],
          [0, 2.3, -0.8, 1.0],
          [-1.0, 1.7, -1.2, 1.0],
          [1.0, 1.7, -1.2, 1.0],
        ])
          top.push([x, y, z, s, s * 0.9, s * 0.92]);
        const all = [...top, ...sp.skull],
          line = [...browLine(0), ...browLine(1)],
          spots = [];
        for (const [cx, cy, cz, a, b, d] of all) {
          const many = Math.round(a * a * 190);
          for (let i = 0; i < many; i++) {
            const v = 1 - (2 * (i + 0.5)) / many,
              w = Math.sqrt(1 - v * v),
              g = i * 2.39996 + cx,
              q = [cx + a * w * Math.cos(g), cy + b * v, cz + d * w * Math.sin(g)];
            // Leave the face smooth and the brows in the clear, and skip what lies inside another shape.
            if (
              q[2] > 0.5 &&
              (q[1] < 1.3 - Math.max(0, Math.abs(q[0]) - 1.6) * 1.2 ||
                line.some(([u, v]) => Math.hypot(q[0] - u, q[1] - v) < 0.46))
            )
              continue;
            if (
              all.some(
                ([ex, ey, ez, ea, eb, ed]) =>
                  ((q[0] - ex) / ea) ** 2 + ((q[1] - ey) / eb) ** 2 + ((q[2] - ez) / ed) ** 2 < 0.96
              )
            )
              continue;
            spots.push({
              q: at(H, ...q),
              out: unit(
                dir(H, (q[0] - cx) / (a * a), (q[1] - cy) / (b * b), (q[2] - cz) / (d * d))
              ),
            });
          }
        }
        wool(skinHead, spots, 0.46, 0.33, 0.12);
      }
      if (dropped) jawZ = jz + jk;
      if (dropped)
        grow(
          frame(H, 0, sp.mouth.y - deep * 0.62, jz + jk * 0.32),
          skinHead,
          [
            Math.max(0.6, Math.max(...flatten(open).map((q) => q[0])) * (sp.mouth.w / 33) + 0.3),
            deep * 0.62,
            jk * 0.64,
          ],
          { k: 0.42 }
        );
      const eyes = [-1, 1].map(seat);
      eyeList = eyes;
      // A smile pushes the cheek up under the eye.
      for (const e of eyes) {
        const low = e.closed ? (e.kind === 'arc' ? 0.12 : 0) : pick(st.mood.low, e.i, 0),
          R = e.r;
        if (low <= 0.02 || low > 0.2) continue;
        grow(
          frame(e.lens, e.d * R * 0.12, -R * 1.42, -0.62),
          skinHead,
          [R * 1.25, R * 0.72, 0.74],
          { k: 0.6 }
        );
      }
      for (const e of eyes) socket(e, skinHead);
      // The mouth is carved from the last solid made.
      if (F.bill) {
        const jaw = mat('#3b2635', { soft: 0.42, spec: 0.56 });
        const horn = mat('#222437', { soft: 0.32, spec: 0.85, fill: 0.06 });
        for (const [i, arc] of F.bill.entries()) {
          m.solid(0.14);
          put(arc, i ? horn : jaw);
        }
      } else mouth();
      if (sp.ears.kind === 'drop') ears(skinHead);
      nose();
      eyes.forEach(eyeball);
      brows();
      if (st.mood.tears) tears();
      if (sp.whiskers) {
        const w = mat(sp.whiskers, { soft: 0.4, spec: 0.6, fill: 0.2 });
        for (const d of [-1, 1])
          for (const [y, dy, len] of [
            [-1.0, 0.24, 1.75],
            [-1.22, -0.06, 1.9],
            [-1.44, -0.36, 1.7],
          ]) {
            // They fan out a little to the front, so that they clear a cheek pushed up by a smile.
            const z = face.z(d * 0.8, y),
              pts = [
                [d * 0.8, y, z - 0.05, 0.036],
                [d * (0.86 + len * 0.42), y + dy * 0.62, z + 0.3, 0.03],
                [d * (0.95 + len), y + dy * 0.9 - 0.12, z - 0.12, 0.014],
              ];
            m.solid(0, { fine: 1 });
            m.tube(H, w, pts);
          }
      }
    }

    /** Cheek fur: locks that lie along the side of the head and flare at the tips, so they read from the side and the back too. */
    function ruff(skinHead) {
      const c = sp.cheeks,
        arms = F.arms.flatMap((a) =>
          [a.limb, ...a.hand].flatMap((e) =>
            e.t === 'E' ? [[...e.f.slice(9), (e.r[0] + e.r[1]) / 2]] : beads3(e)
          )
        ),
        toArm = (p) =>
          arms.reduce(
            (least, b) => Math.min(least, hyp(p[0] - b[0], p[1] - b[1], p[2] - b[2]) - b[3]),
            9
          );
      Sculpt.probe(m, (away) => {
        // How far out the side of the head is, at a height and a depth.
        const side = (d, y, z) => {
          let x = 3.6;
          for (let n = 0; n < 12; n++) x -= away(...at(H, d * x, y, z)) * 0.9;
          return x;
        };
        // One tuft with three points of different lengths. The roots run together on the cheek; the tips lie back along the head.
        for (const d of [-1, 1])
          for (const [y, dy, long, r] of [
            [0.44, 0.02, 0.74, 0.4],
            [0, -0.16, 1, 0.44],
            [-0.44, -0.36, 0.78, 0.38],
          ]) {
            const y0 = c.y + y * c.s,
              x0 = side(d, c.y + y * 0.6, 0.62),
              x1 = side(d, y0 + dy * 0.4, 0);
            // Fur gives way: it stops short of a raised arm, a hand or a shoulder, or folds away altogether.
            let len = 0;
            const tip = (l) => [
              d * (x1 + l * 0.8 * c.s),
              y0 + dy * (l / long),
              -0.08 - l * 0.72 * c.s,
            ];
            while (
              len < long &&
              toArm(at(H, ...tip(len))) > 0.14 + 0.2 * (1 - len / long) &&
              (len < long * 0.6 || away(...at(H, ...tip(len))) > 0.1)
            )
              len += 0.1;
            len = Math.min(long, len);
            if (len < 0.35) continue;
            m.tube(
              H,
              skinHead,
              [
                [d * (x0 - 0.3), c.y + y * 0.6, 0.66, r * 0.8],
                [d * (x1 + 0.02), y0 + dy * 0.35, -0.02, r * Math.min(1, 0.5 + len * 0.6)],
                [...tip(len), 0.03],
              ],
              { k: 0.22 }
            );
          }
      });
    }

    // ── ears ──
    function ears(skinHead) {
      const E = sp.ears;
      for (const e of F.ears) {
        const f = e.f,
          d = e.d,
          inner =
            E.inner &&
            mat(E.inner, {
              soft: 0.6,
              spec: 0.35,
              skin: 1,
              paint(x, y, z, nx, ny, nz, mt) {
                const p = into(f, [x, y, z]);
                tint(
                  mt,
                  lin(E.deep),
                  0.8 *
                    (1 -
                      step01(
                        0.1,
                        0.95,
                        Math.hypot(
                          (p[0] + d * 0.1) / (E.r[0] * 0.75),
                          (p[1] - (E.kind === 'round' || E.kind === 'oval' ? 0 : 0.3)) /
                            (E.r[1] * 0.7)
                        )
                      ))
                );
              },
            });
        if (E.kind === 'round' || E.kind === 'oval') {
          const [a, b, z] = E.r,
            y = E.kind === 'oval' ? 0.1 : 0;
          for (const q of e.p) put(q, skinHead, q.lock ? 0.16 : 0.24);
          if (!E.fluff)
            m.ellipsoid(
              frame(f, -d * a * 0.22, y - b * 0.62, -0.04),
              skinHead,
              [a * 0.66, b * 0.42, z * 1.25],
              { k: 0.36 }
            );
          m.ellipsoid(
            frame(f, d * -0.04, y - 0.06, z * 1.02),
            inner,
            [a * 0.7, b * 0.72, z * 0.88],
            { cut: true, k: 0.12 }
          );
          if (E.fluff) {
            // The hair takes the colour of the coat at its roots, so there is no seam where it leaves the head.
            const pale = mat(sp.light, {
              ...FUR,
              paint(x, y, z, nx, ny, nz, mt) {
                const p = into(f, [x, y, z]);
                tint(mt, lin(sp.fur), 1 - step01(-0.72, -0.18, (p[0] * d) / a));
              },
            });
            // Long soft hair: it springs from the inner edge in one mass, fans out and hangs down over the lower rim.
            for (const [turn, l, r] of [
              [52, 0.9, 0.3],
              [22, 1.24, 0.36],
              [-6, 1.06, 0.38],
              [-34, 1.36, 0.4],
              [-62, 1.16, 0.36],
            ]) {
              const c0 = Math.cos(turn * RAD),
                s0 = Math.sin(turn * RAD),
                p = (t, sag) => [
                  d * (-0.52 * a + c0 * l * t * 1.3),
                  (-0.02 + s0 * 0.22) * b + s0 * l * t * 1.3 - sag,
                ];
              m.tube(
                f,
                pale,
                [
                  [...p(0, 0), z * 0.6, r],
                  [...p(0.55, 0.02), z * 1.15, r * 0.95],
                  [...p(1, 0.24), z * 1.05, 0.06],
                ],
                { k: 0.2 }
              );
            }
          }
        } else if (E.kind === 'long') {
          const rim = mat(E.rim || sp.fur, {
            ...FUR,
            paint(x, y, z, nx, ny, nz, mt) {
              const p = into(f, [x, y, z]);
              tint(mt, lin(sp.dark), 0.75 * step01(1.3, 2.2, p[1]));
              tint(mt, lin(sp.fur), 0.8 * (1 - step01(-0.5, 0.35, p[1])));
            },
          });
          m.loft(
            f,
            rim,
            [
              [-1.15, 0, 0, 0, 0],
              [-0.95, 0.42, -0.4, 0, 0.38],
              [-0.4, 0.7, -0.44, 0, 0.36],
              [0.3, 0.84, -0.4, 0, 0.3],
              [0.9, 0.74, -0.33, 0, 0.24],
              [1.5, 0.48, -0.24, 0, 0.17],
              [2.0, 0.22, -0.13, 0, 0.1],
              [2.25, 0, 0, 0, 0],
            ],
            { k: 0.24 }
          );
          m.extrude(
            frame(f, 0, 0, 0.36),
            inner,
            flatten(
              Trace.through(
                [
                  [0, 0.55],
                  [0.5, -0.25],
                  [0.46, -0.95],
                  [0.06, -1.75, 1],
                  [-0.44, -0.95],
                  [-0.48, -0.25],
                ].map(([x, y, z]) => [x * d * 100, y * 100, z])
              ),
              5
            ).map(([x, y]) => [x / 100, -y / 100]),
            0.26,
            0.08,
            { cut: true, k: 0.12 }
          );
        } else if (E.kind === 'point') {
          m.loft(
            f,
            skinHead,
            [
              [-1.5, 0, 0, 0, 0],
              [-1.2, 0.85, -0.6, 0, 0.55],
              [-0.6, 1.1, -0.6, 0, 0.5],
              [0, 1.03, -0.52, 0, 0.4],
              [0.7, 0.74, -0.38, 0, 0.27],
              [1.3, 0.42, -0.24, 0, 0.17],
              [1.72, 0.18, -0.12, 0, 0.09],
              [1.9, 0, 0, 0, 0],
            ],
            { k: 0.26 }
          );
          m.extrude(
            frame(f, 0, 0, 0.42),
            inner,
            flatten(
              Trace.through(
                [
                  [-0.62, 0.45],
                  [0.05, 0.62],
                  [0.68, 0.4],
                  [0.46, -0.6],
                  [0.06, -1.32, 1],
                  [-0.4, -0.6],
                ].map(([x, y, z]) => [x * 100, y * 100, z])
              ),
              5
            ).map(([x, y]) => [x / 100, -y / 100]),
            0.28,
            0.08,
            { cut: true, k: 0.12 }
          );
        } else if (e.drop) {
          const [r0, p1, p2, p3] = e.drop,
            coat = mat(sp.earFur, { ...FUR }),
            path = [
              [...r0, 0.42],
              [...p1, 0.52],
              [...p2, 0.66],
              [...p3, 0.5],
            ],
            fwd = dir(H, 0, 0, 1);
          m.solid(0.16);
          // A flat, heavy ear: two tubes side by side, front and back, under one coat of curls.
          const bare = Sculpt.model();
          for (const on of [m, bare])
            for (const s of [-1, 1])
              on.tube(
                WORLD,
                coat,
                path.map((q, i) => [...Rig.add(q, fwd, s * [0.12, 0.26, 0.4, 0.26][i]), q[3]]),
                { k: 0.3 }
              );
          const b = Flat.beads(
            path.map((q, i) => [q[0], q[1], q[2], q[3] + [0, 0.05, 0.1, 0.06][i]]),
            5
          ).map((q) => q[5]);
          wool(coat, fleece(b, 0.1, 1.1, 0.46, 0.33), 0.46, 0.33, undefined, bare);
        }
      }
    }

    // ── eyes and lids ──
    // An eye is a lens let into the head, not a ball that stands on it: its rim lies in the skin and only a low
    // dome rises out of the socket. So the far eye of a turned head narrows with the face and never leaves its outline.
    /** Where one eye sits: the plane its rim lies in, found by feeling round the rim, and how high the dome is. */
    function seat(d) {
      const e = sp.eye,
        i = d > 0 ? 1 : 0,
        r = e.r * 1.07 * (st.mood.wide || 1),
        x = d * e.x,
        around = Array.from({ length: 8 }, (_, n) => [
          Math.cos((n * Math.PI) / 4),
          Math.sin((n * Math.PI) / 4),
        ]).map(([u, v]) => [u, v, skin(x + u * r * 0.9, e.y + v * r)]),
        c0 = around.reduce((s, q) => s + q[2], 0) / 8,
        a = around.reduce((s, q) => s + q[2] * q[0], 0) / 4 / (r * 0.9),
        b = around.reduce((s, q) => s + q[2] * q[1], 0) / 4 / r,
        // Turned out a little less than the skin itself, or the far eye would be gone too soon.
        n = unit([-a * 0.86, -b, 1]),
        above = (px, py, pz) => (px - x) * n[0] + (py - e.y) * n[1] + (pz - c0) * n[2],
        // The rim follows the lowest skin round it, or a gap would open under the outer corner.
        sink = Math.min(...around.map(([u, v, z]) => above(x + u * r * 0.9, e.y + v * r, z))) * 0.7,
        swell = above(x, e.y, skin(x, e.y)) - sink,
        X = unit(cross([0, 1, 0], n)),
        Y = cross(n, X),
        o = at(H, x + n[0] * sink, e.y + n[1] * sink, c0 + n[2] * sink),
        lens = [...dir(H, ...X), ...dir(H, ...Y), ...dir(H, ...n), ...o],
        kind = pick(st.mood.eye, i, 'open'),
        h = swell + r * 0.17,
        R = r * 1.27;
      // `f` and `R` are the same eye told as a ball, for glasses and for the handles on the canvas.
      return {
        d,
        i,
        r,
        h,
        swell,
        lens,
        kind,
        closed: kind === 'arc' || kind === 'shut' || kind === 'squeeze' || st.blink >= 0.96,
        R,
        f: frame(lens, 0, 0, h - R),
      };
    }
    /** What the eye does to the skin round it: a soft rim for an open eye, a low swelling with a pressed-in line for a shut one. */
    function socket({ d, r, h, swell, lens, kind, closed }, skinHead) {
      if (!closed) {
        m.ring(frame(lens, 0, 0, 0.01), skinHead, r * 1.03, 0.075, { k: 0.26 });
        return;
      }
      const top = swell + r * 0.09;
      // Its middle lies deep, where the way out is the same on all sides, so the skin runs over without a ripple.
      grow(frame(lens, 0, 0, -0.6), skinHead, [r * 1.15, r * 1.1, top + 0.6], { k: 0.4 });
      const crease = mat(
          sp.whiskers ? '#c9cde6' : sp.spots ? '#f4c39c' : sp.tako || sp.bill ? sp.pale || sp.line : sp.dark,
          { soft: 0.9, spec: 0.05, fill: sp.whiskers ? 0.4 : sp.spots ? 0.22 : 0 }
        ),
        // Finer where it turns away, or the line would bite a notch out of the profile.
        slim = 0.4 + 0.6 * facing(lens.slice(6, 9)),
        press = (pts) =>
          m.tube(
            lens,
            crease,
            pts.map(([x, y, w]) => [x * r, y * r, over(lens, x * r, y * r), w * r * slim]),
            { cut: true, k: 0.03 }
          ),
        way = kind === 'arc' ? 1 : -1;
      if (kind === 'squeeze')
        for (const s of [-1, 1])
          press([
            [d * 0.7, s * 0.46, 0.05],
            [d * 0.12, s * 0.23, 0.1],
            [-d * 0.5, s * 0.01, 0.085],
          ]);
      else
        press(
          [-1, -0.62, -0.22, 0.22, 0.62, 1].map((t) => [
            t * 0.82,
            (way > 0 ? -0.18 : 0.14) + way * 0.44 * (1 - t * t),
            0.045 + 0.065 * (1 - t * t),
          ])
        );
    }
    function eyeball({ d, i, r, h, lens, kind, closed }) {
      if (closed) return;
      const lash = mat(sp.whiskers ? '#14162a' : sp.dark, { soft: 0.6, spec: 0.3 }),
        lidSkin = mat(lidColour(), { ...FUR }),
        cam = st.cam,
        up = Math.max(pick(st.mood.up, i, 0), st.blink),
        low = pick(st.mood.low, i, 0),
        tilt = pick(st.mood.tilt, i, 0) * d,
        special = kind === 'heart' || kind === 'star',
        dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        Lx = lens.slice(0, 3),
        Ly = lens.slice(3, 6);
      // A lid seen edge on is thinner still, or it would leave a step in the outline.
      const thin = 0.45 + 0.55 * facing(lens.slice(6, 9));
      // Lids and lashes are thin shells over the same dome with the opening cut out, so they hug the eye and end at its rim.
      const shell = (mt, lift, f, w, hh) => {
        m.solid(0.03);
        m.ellipsoid(lens, mt, [r + lift * 0.5, r + lift * 0.5, h + lift * thin]);
        m.ellipsoid(f, mt, [w, hh, 1.4], { cut: true });
      };
      const heavy = clamp01(up / 0.3),
        top = r * (0.94 - up * 1.84),
        w = r * (1.03 + heavy * 0.45 + up * 1.5),
        hh = r * (1.02 + heavy * 0.4),
        turned = frame(lens, 0, 0, 0, tilt * 0.9);
      if (!special || up > 0.02)
        shell(
          lash,
          0.03,
          frame(turned, -d * r * 0.035 * (1 - heavy), top - hh - r * 0.05, 0),
          w,
          hh
        );
      if (up > 0.06) shell(lidSkin, 0.075, frame(turned, 0, top - hh + r * 0.045, 0), w, hh);
      if (low > 0.02) {
        m.solid(0.03);
        m.ellipsoid(lens, lidSkin, [r + 0.03, r + 0.03, h + 0.06]);
        m.half(frame(frame(lens, 0, -r * (0.94 - low * 1.7), 0, tilt * 0.4), 0, 0, 0, 180, 0, 34), {
          k: 0.03,
        });
      }
      // The gaze goes part of the way to the viewer and never slides out of sight.
      const D = cam ? cam.D : [0, 0, 1],
        cR = cam ? cam.R : [1, 0, 0],
        cU = cam ? cam.U : [0, 1, 0],
        A = sp.eye.cat ? 0.36 : (sp.eye.big ? sp.eye.big * 0.95 : 0.76) * (st.mood.iris || 1),
        slit = 0.36 * (st.mood.slit || 1),
        most = 1 - A + 0.05,
        held = (x, y, lim) => {
          const l = Math.hypot(x, y),
            k = l > lim ? lim / l : 1;
          return [x * k, y * k];
        },
        near = held(
          dot(D, Lx) * 0.36,
          dot(D, Ly) * 0.2,
          special ? 0.1 : sp.eye.cat ? 0.3 : 1 - A - 0.03
        ),
        [px, py] = held(
          near[0] + st.gaze[0] * 0.32,
          near[1] - st.gaze[1] * 0.3,
          special ? 0.14 : most
        ),
        // Reflect the key light in both eyes, with a larger, softer catchlight for the broad source.
        source = Studio.LIGHTS[st.light] || Studio.LIGHTS.studio,
        shine = [
          source === Studio.LIGHTS.studio
            ? [-0.27, 0.3, 0.2]
            : [source.key[0] * 0.46, source.key[1] * 0.39, 0.16 + source.sky * 0.08],
          [source.filler ? -0.25 : 0.25, -0.24, 0.09],
        ].map(([x, y, q]) => [
          ...held(
            px * 0.9 + x * dot(cR, Lx) + y * dot(cU, Lx),
            py * 0.9 + x * dot(cR, Ly) + y * dot(cU, Ly),
            0.7
          ),
          q,
        ]),
        dark = lin('#141726'),
        iris = lin(sp.eye.iris),
        white = [1.3, 1.3, 1.3],
        under = lin(sp.eye.cat ? '#6f8f22' : '#a9b6cc');
      const ball = mat(sp.eye.cat ? sp.eye.iris : '#f7f9fb', {
        soft: 0.24,
        spec: 0.38,
        fill: sp.eye.cat ? 0.14 : 0.16,
        paint(x, y, z, nx, ny, nz, mt, foot) {
          const q = into(lens, [x, y, z]),
            u = q[0] / r,
            v = q[1] / r,
            e = foot / r + 0.012,
            t = into(turned, [x, y, z]);
          // The lid leaves soft shade on the top of the eye.
          tint(
            mt,
            under,
            0.8 *
              (1 -
                step01(
                  -0.02,
                  0.4,
                  (top - hh * (1 - Math.sqrt(Math.max(0, 1 - (t[0] / w) ** 2))) - t[1]) / r
                ))
          );
          if (special) return;
          const a = u - px,
            b = v - py;
          if (sp.eye.cat) {
            tint(mt, lin('#8fae2e'), 0.7 * step01(0.1, 0.85, b));
            const s = Math.hypot(a / (slit * 0.86), b / 0.78) - 1;
            tint(mt, dark, 1 - step01(-e * 3, e * 3, s));
          } else {
            const s = Math.hypot(a, b);
            if (s < A + 0.1) {
              tint(mt, dark, 1 - step01(A - e, A + e, s));
              const g = Math.hypot(a / (A * 0.86), (b + A * 0.12) / (A * 0.86));
              tint(mt, iris, 0.95 * step01(A * 0.16, A * 0.62, -b) * (1 - step01(0.88, 1, g)));
            }
          }
          for (const [sx, sy, w1] of shine)
            tint(mt, white, 1 - step01(w1 - e, w1 + e, Math.hypot(u - sx, v - sy)));
        },
      });
      m.solid(0);
      m.ellipsoid(lens, ball, [r, r, h]);
      if (special) {
        // A heart or a star is a low cushion on the dome, small enough to stay inside the white.
        const s = r * (kind === 'heart' ? 0.0235 : 0.026);
        m.solid(0);
        m.extrude(
          frame(
            lens,
            px * r,
            py * r,
            h * Math.sqrt(1 - px * px - py * py) - 0.03 - 0.1 * (1 - facing(lens.slice(6, 9)))
          ),
          mat(kind === 'heart' ? '#d92f55' : '#ffb02e', { soft: 0.12, spec: 1.2, fill: 0.08 }),
          flatten(
            kind === 'heart'
              ? 'M0 22C-48-7-14-37 0-16C14-37 48-7 0 22Z'
              : 'M0-30Q4-4 26 0Q4 3 0 30Q-4 4-26 0Q-4-4 0-30Z',
            kind === 'heart' ? 16 : 9
          ).map(([x, v]) => [x * s, -v * s]),
          0.1,
          0.05,
          { dome: 0.07 }
        );
      }
    }
    /** A lid wears the colour the face has round the eye. */
    function lidColour() {
      const mask = sheetOf(sp)
        .filter((e) => e.v && readSheet(e.v, sp.eye.x, sp.eye.y + sp.eye.r * 0.6) < 0)
        .pop();
      return mask ? (sp.spots ? '#94492f' : mask.col) : sp.crown?.fur || sp.fur;
    }
    /** One brow, as points along its line in the head's own space. */
    function browLine(i) {
      const d = i ? 1 : -1,
        [lift, bt] = browOf(st.mood.brow, i),
        y0 = sp.eye.y + sp.brow + 0.07 + lift * 0.62,
        a = bt * d * RAD;
      // Without fur, ears or a nose, brows have more to say.
      const big = sp.tako ? 1.4 : 1.1;
      return [-1, -0.5, 0, 0.5, 1].map((t) => {
        const x = t * 0.34 * big,
          y = (0.1 * (1 - t * t) - 0.04) * big,
          u = d * sp.eye.x + x * Math.cos(a) - y * Math.sin(a),
          v = y0 + x * Math.sin(a) + y * Math.cos(a);
        return [u, v, (0.035 + 0.055 * (1 - t * t)) * (sp.tako ? 1.25 : 1)];
      });
    }
    function brows() {
      const b = mat(sp.whiskers ? '#a3a8cf' : sp.pale || sp.dark, { soft: 0.6, spec: 0.35 });
      for (const i of [0, 1]) {
        m.solid(0);
        // They lie on the fur as low pads, so the far one bends with the head and never hangs off its edge.
        m.tube(
          H,
          b,
          browLine(i).map(([u, v, r]) => {
            const n = face.normal(u, v),
              q = Rig.add([u, v, skin(u, v)], n, -r * (0.45 + 0.6 * (1 - facing(dir(H, ...n)))));
            return [...q, r];
          })
        );
      }
    }
    /** Two happy tears, squeezed out at the outer corners of the eyes. */
    function tears() {
      const water = mat('#6cbcf0', { soft: 0.1, spec: 1.5, fill: 0.16 });
      for (const d of [-1, 1]) {
        // A yawn squeezes out only one.
        if (st.mood.tears < 1 && d < 0) continue;
        const x = d * (sp.eye.x + sp.eye.r * 0.92),
          y = sp.eye.y - sp.eye.r * 0.3;
        // On the far side of a turned head a tear would only be a blue bead on the outline.
        if (facing(dir(H, ...face.normal(x, y))) < 1) continue;
        const g = frame(face.lay(x, y, 1, skin(x, y) - face.z(x, y)), 0, 0, 0.05, d * 34),
          s = sp.eye.r;
        m.solid(0);
        m.ellipsoid(frame(g, 0, -s * 0.18, 0), water, [s * 0.26, s * 0.27, s * 0.2]);
        m.tube(
          g,
          water,
          [
            [0, -s * 0.1, 0, s * 0.2],
            [0, s * 0.18, 0, s * 0.12],
            [0, s * 0.42, -0.02, s * 0.035],
          ],
          { k: 0.1 }
        );
      }
    }

    // ── nose and mouth ──
    function nose() {
      const n = sp.nose;
      if (n.kind === 'none') return;
      const f = face.lay(0, n.y, 0.4),
        skin = mat(n.c, { soft: n.kind === 'cat' ? 0.35 : 0.16, spec: 1.05, fill: 0.02 });
      m.solid(0.2);
      if (n.kind === 'koala') {
        m.ellipsoid(frame(f, 0, 0.05, 0.02), skin, [n.w * 0.9, n.h * 0.98, n.d], { k: 0 });
        m.ellipsoid(frame(f, 0, -0.45, 0.06), skin, [n.w * 0.8, n.h * 0.52, n.d * 0.9], {
          k: 0.25,
        });
        for (const d of [-1, 1])
          m.ellipsoid(frame(f, d * 0.33, -0.74, n.d * 0.86, 0, d * 18), skin, [0.13, 0.085, 0.3], {
            cut: true,
            k: 0.12,
          });
      } else {
        const k = n.w;
        for (const d of [-1, 1])
          m.ellipsoid(
            frame(f, d * k * 0.46, n.h * 0.26, 0),
            skin,
            [k * 0.56, n.h * 0.62, n.d * 0.82],
            { k: 0.22 }
          );
        m.ellipsoid(frame(f, 0, -n.h * 0.34, 0), skin, [k * 0.44, n.h * 0.62, n.d * 0.74], {
          k: 0.24,
        });
        m.ellipsoid(frame(f, 0, n.h * 0.24, 0.05), skin, [k * 0.5, n.h * 0.6, n.d * 0.86], {
          k: 0.2,
        });
        if (n.kind === 'button')
          for (const d of [-1, 1])
            m.ellipsoid(
              frame(f, d * k * 0.5, -n.h * 0.18, n.d * 0.68, 0, d * 24),
              skin,
              [0.1, 0.075, 0.24],
              { cut: true, k: 0.1 }
            );
      }
    }
    function mouth() {
      if (st.hush) return; // out of sight behind an edge
      const M = Draw.mouthOf(sp, st.mouth),
        w = sp.mouth.w / 33,
        my = sp.mouth.y,
        pale = sp.lip || (sp.mouth.cat ? sp.pale : ''),
        groove = mat(pale || '#3a2028', { soft: 0.85, spec: 0.1, fill: pale ? 0.5 : 0 }),
        // Everything here is carved from the head, which was the last solid made.
        carve = (pts, k = 0.05) =>
          m.tube(
            H,
            groove,
            pts.map(([x, y, r]) => [x, y, skin(x, y), r]),
            { cut: true, k }
          );
      /** The line from the nose, down to exactly where the lip is. Where the two nearly touch there is none. */
      const stem = (to) => {
        const from = sp.nose.y - sp.nose.h * (sp.mouth.cat ? 0.6 : 0.7);
        if ((sp.mouth.cat || sp.nose.kind === 'button') && from - to > 0.12)
          carve([
            [0, from, 0.05],
            [0, (from + to) / 2, 0.048],
            [0, to, 0.048],
          ]);
      };
      if (M.open) return cavern(M, w, my, stem);
      // A line that is drawn in the skin, thickest in the middle and fine at both ends.
      const pts = flatten(M.line, 6).map(([x, y]) => [x * w, my - y * w]),
        n = pts.length - 1;
      stem(
        sp.mouth.cat && M.top != null
          ? my - M.top * w
          : pts.reduce((a, q) => (Math.abs(q[0]) < Math.abs(a[0]) ? q : a))[1]
      );
      carve(pts.map(([x, y], i) => [x, y, 0.036 + 0.026 * Math.min(1, 5 * (i / n) * (1 - i / n))]));
      if (M.tip) tongueTip(pts, M.tip * w);
      if (M.out)
        tongueOut(pts.reduce((a, q) => (Math.abs(q[0]) < Math.abs(a[0]) ? q : a))[1] - 0.04);
    }
    function tonguePink() {
      return mat('#ec7d86', { soft: 0.36, spec: 0.8, skin: 1, fill: 0.08 });
    }
    /** Only the tip of the tongue, at one corner of a mouth that is busy with something. */
    function tongueTip(pts, x) {
      const y = pts.reduce((a, q) => (Math.abs(q[0] - x) < Math.abs(a[0] - x) ? q : a))[1],
        k = sp.mouth.w / 0.66;
      m.solid(0.08);
      m.ellipsoid(frame(H, x, y - 0.12 * k, skin(x, y - 0.12 * k) - 0.02), tonguePink(), [
        0.23 * k,
        0.25 * k,
        0.13,
      ]);
    }
    /** A tongue that hangs over the lower lip: flat, wide and folded down the middle. */
    function tongueOut(y0) {
      const k = sp.mouth.w / 0.66,
        pink = tonguePink(),
        z0 = skin(0, y0),
        // It follows the chin a little way and then hangs by its own weight.
        way = unit([0, -1, Math.max(-0.8, (skin(0, y0 - 0.35) - z0) / 0.35) * 0.85]),
        side = [0, -way[2], way[1]],
        f = (t, out) => [
          ...dir(H, 1, 0, 0),
          ...dir(H, ...way.map((v) => -v)),
          ...dir(H, 0, -side[1], -side[2]),
          ...at(H, 0, y0 + way[1] * t * k, z0 + way[2] * t * k + out),
        ];
      m.solid(0.16);
      m.ellipsoid(f(0.12, -0.05), pink, [0.33 * k, 0.2 * k, 0.12]);
      m.ellipsoid(f(0.36, 0.02), pink, [0.34 * k, 0.29 * k, 0.12]);
      m.ellipsoid(f(0.55, 0.035), pink, [0.27 * k, 0.2 * k, 0.11]);
      m.tube(
        H,
        mat('#cf5a66', { soft: 0.5, spec: 0.4, skin: 1 }),
        [0.02, 0.3, 0.52].map((t, i) => [
          0,
          y0 + way[1] * t * k,
          z0 + way[2] * t * k + [0.09, 0.16, 0.165][i],
          [0.03, 0.034, 0.012][i],
        ]),
        { cut: true, k: 0.06 }
      );
    }
    /** An open mouth: carved out of the muzzle, with teeth and tongue set back behind the lips all the way round. */
    function cavern(M, w, my, stem) {
      const raw = flatten(M.open, 14),
        deep = Math.max(...raw.map((q) => q[1])) * w,
        [, cy0, cz0, , cb, cc] = sp.skull[sp.skull.length - 1],
        // A wide laugh drops the jaw; the mouth itself gives a little too.
        v =
          w *
          Math.max(
            sp.tako ? 0.6 : 0.86,
            Math.min(1, (my - (cy0 - cb) - (sp.tako ? 0.62 : 0.12)) / deep)
          ),
        P0 = raw.map(([x, y]) => [x * w, my - y * v]),
        hi = Math.max(...P0.map((q) => q[1])),
        low = Math.min(...P0.map((q) => q[1])),
        half = Math.max(...P0.map((q) => q[0])),
        cy = (hi + low) / 2,
        /** The upper lip over x. */
        lip = (x) => {
          let y = low;
          for (let i = 0, j = P0.length - 1; i < P0.length; j = i++) {
            const [a, b] = P0[i],
              [c0, e] = P0[j];
            if (a !== c0 && (x - a) * (x - c0) <= 0)
              y = Math.max(y, b + ((e - b) * (x - a)) / (c0 - a));
          }
          return y;
        },
        f = frame(H, 0, cy, skin(0, cy)),
        inside = mat('#5a2032', {
          soft: 0.75,
          spec: 0.2,
          paint(x, y, z, nx, ny, nz, mt) {
            const q = into(f, [x, y, z]);
            tint(mt, lin('#33101d'), step01(0.05, 0.8, -q[2]));
          },
        });
      stem(lip(0));
      m.extrude(
        frame(f, 0, 0, 0.45),
        inside,
        P0.map(([x, y]) => [x, y - cy]),
        1.25,
        0.05,
        { cut: true, k: 0.12 }
      );
      if (M.tongue) {
        const [, ty, a, b] = M.tongue,
          tall = b * w * 0.94,
          y = Math.max(my - ty * v, low + tall * 0.7),
          back = 0.5;
        m.solid(0.05);
        const g = frame(H, 0, y, skin(0, Math.max(low + 0.05, y)) - 0.15 - back, 0, 0, -10);
        m.ellipsoid(g, tonguePink(), [Math.min(half * 0.86, a * w * 1.12), tall, back]);
        m.tube(
          g,
          mat('#cf5a66', { soft: 0.5, spec: 0.4, skin: 1 }),
          [
            [0, tall * 0.75, back * 0.72, 0.02],
            [0, tall * 0.35, back * 0.97, 0.035],
            [0, -tall * 0.5, back * 0.9, 0.015],
          ],
          { cut: true, k: 0.08 }
        );
      }
      if (M.teeth) {
        // One band that bows round behind the upper lip from corner to corner and thins out towards both.
        const X = half * 0.93,
          thick = Math.max(...flatten(M.teeth).map((q) => q[1])) * v + (lip(0) - my),
          yt = lip(0) - thick * 0.5,
          z0 = skin(0, yt) - 0.13,
          z1 = skin(X, lip(X * 0.98)) - 0.13,
          az = Math.max(0.2, (z0 - z1) / 0.55),
          tip = (Math.atan2(skin(0, yt + 0.15) - skin(0, yt - 0.15), 0.3) * 180) / Math.PI,
          g = frame(H, 0, yt, z0 - az),
          edge = Array.from({ length: 17 }, (_, i) => {
            const x = (i / 8 - 1) * X;
            return [x, lip(x) - thick * Math.sqrt(Math.max(0, 1 - (x / X) ** 2)) - yt];
          });
        m.solid(0.03);
        m.ellipsoid(
          frame(g, 0, 0, 0, 0, 0, Math.max(-24, Math.min(24, tip)) * 0.5),
          mat('#fffdf8', { soft: 0.25, spec: 0.8, fill: 0.3 }),
          [X / 0.893, Math.max(0.42, thick * 1.7), az]
        );
        m.extrude(
          frame(g, 0, 0, az * 0.5),
          inside,
          [[-X * 1.6, edge[0][1]], ...edge, [X * 1.6, edge[16][1]], [X * 1.6, -2], [-X * 1.6, -2]],
          az + 0.4,
          0.03,
          { cut: true }
        );
      }
    }
  }
  return { build, flatten, tint };
})();

// ── things to hold, wear and set round the head, sculpted ────────────────────
// The same grips, frames and sizes as the flat drawings in Things, so a pose reads the same in both.
const Kit = (() => {
  const { frame, aim, at, dir, into, unit, cross, WORLD } = Sculpt,
    lin = Studio.lin,
    RAD = Math.PI / 180,
    U = 56;
  const circle = (r, n = 30) =>
    Array.from({ length: n }, (_, i) => [
      r * Math.cos((i * 2 * Math.PI) / n),
      r * Math.sin((i * 2 * Math.PI) / n),
    ]);
  const outline = (d, k = 1 / U, per = 9) => Clay.flatten(d, per).map(([x, y]) => [x * k, -y * k]);
  const sparkShape = (k) =>
    Array.from({ length: 40 }, (_, i) => {
      const a = (i * Math.PI) / 20,
        x = Math.cos(a),
        y = Math.sin(a);
      return [k * 0.82 * Math.sign(x) * Math.abs(x) ** 3.7, k * Math.sign(y) * Math.abs(y) ** 3.7];
    });
  const heartShape = (k) => outline(Things.HEART, k / 24, 26);

  function held(t) {
    const { m, J, st, c, mat, gloss } = t,
      f = J.held,
      d = J.holds,
      up = Figure.lift(st.prop, t.sp.hand),
      solid = m.solid,
      rod = (f0, h, a, b, r = 0.05) => m.cone(f0, t.last, h, a, b, r);
    const Q = {
      lollipop() {
        const g = frame(f, 0, 1.88 + up, 0),
          on = lin(c.on);
        solid(0);
        t.last = gloss('#fffaf0');
        rod(frame(f, 0, up / 2, 0), 1.3 + up / 2, 0.085, 0.085, 0.04);
        solid(0);
        m.cone(
          frame(g, 0, 0, 0, 0, 0, 90),
          gloss(c.brand, {
            soft: 0.08,
            spec: 1.6,
            paint(x, y, z, nx, ny, nz, mt, foot) {
              const p = into(g, [x, y, z]),
                r = Math.hypot(p[0], p[1]),
                a = Math.atan2(p[1], p[0]),
                u = r / 0.98 - (a / 6.2832) * 0.42,
                w = Math.abs(((((u / 0.42) % 1) + 1) % 1) - 0.5);
              if (r < 0.9)
                Clay.tint(mt, on, 1 - Sculpt.step01(0.15 - foot * 2, 0.15 + foot * 2, w));
            },
          }),
          0.26,
          1.0,
          1.0,
          0.18
        );
      },
      tea() {
        const k = frame(f, d * 1.42, 0.05, 0),
          main = gloss(c.brand);
        solid(0.05);
        m.cone(k, main, 0.94, 0.62, 0.92, 0.12);
        m.cone(frame(k, 0, 0.42, 0), main, 0.7, 0.56, 0.85, 0.05, { cut: true, k: 0.05 });
        m.tube(
          k,
          main,
          [
            [-d * 0.78, 0.5, 0, 0.12],
            [-d * 1.5, 0.78, 0, 0.13],
            [-d * 1.54, -0.56, 0, 0.13],
            [-d * 0.6, -0.5, 0, 0.12],
          ],
          { k: 0.08 }
        );
        solid(0);
        m.cone(
          frame(k, 0, 0.62, 0),
          mat('#7a4632', { soft: 0.08, spec: 1.2 }),
          0.06,
          0.74,
          0.78,
          0.03
        );
        solid(0);
        m.extrude(frame(k, 0, 0.0, 0.76, 0, 0, 9), gloss(c.on), heartShape(0.42), 0.1, 0.05, {
          dome: 0.05,
        });
      },
      phone() {
        // It lies in the palm, so that nothing of the hand comes through the case.
        const k = frame(f, 0, 0.98, 0),
          face = d < 0 ? 0.28 : -0.28;
        solid(0);
        m.box(k, gloss(c.brand, { soft: 0.28 }), [0.76, 1.4, 0.12], 0.11);
        solid(0);
        m.box(
          frame(k, 0, 0, -0.1),
          mat('#dff1ff', { soft: 0.1, fill: 0.3 }),
          [0.68, 1.3, 0.05],
          0.03
        );
        solid(0);
        m.box(frame(k, face, 0.86, 0.11), gloss(c.deep), [0.26, 0.34, 0.06], 0.055);
        for (const [y, r] of [
          [1.02, 0.13],
          [0.72, 0.1],
        ]) {
          solid(0);
          m.ellipsoid(frame(k, face, y, 0.16), mat('#20263a', { soft: 0.04, spec: 1.7 }), [
            r,
            r,
            0.06,
          ]);
        }
        solid(0);
        m.extrude(frame(k, 0, 0.12, 0.1), gloss(c.on), sparkShape(0.36), 0.06, 0.04, {
          dome: 0.04,
        });
      },
      balloon() {
        const b = frame(f, 0.25, 4.72, 0),
          skin = mat(c.brand, { soft: 0.07, spec: 1.7, skin: 0.4 });
        solid(0);
        m.tube(f, mat('#8a91a0', { soft: 0.6 }), [
          [0, -1.05, 0.05, 0.035],
          [-0.12, 0.2, 0, 0.035],
          [0.12, 1.4, 0, 0.035],
          [0.1, 2.4, 0, 0.035],
          [0.25, 3.2, 0, 0.035],
        ]);
        solid(0.35);
        m.ellipsoid(b, skin, [1.32, 1.5, 1.32]);
        m.ellipsoid(frame(b, 0, -1.15, 0), skin, [0.5, 0.6, 0.5], { k: 0.7 });
        m.cone(frame(b, 0, -1.78, 0), skin, 0.12, 0.24, 0.08, 0.05, { k: 0.06 });
      },
      magnifier() {
        const g = frame(f, 0, 1.5 + up, 0);
        solid(0);
        m.cone(frame(f, 0, -0.35 + up / 2, 0), gloss(c.deep), 0.85 + up / 2, 0.2, 0.17, 0.12);
        solid(0.05);
        m.ring(g, gloss(c.brand), 1.0, 0.16);
        m.cone(frame(f, 0, 0.42 + up, 0), gloss(c.brand), 0.16, 0.21, 0.21, 0.05);
        solid(0);
        m.ellipsoid(
          g,
          mat('#e4f5fb', {
            soft: 0.03,
            spec: 1.6,
            fill: 0.2,
            paint(x, y, z, nx, ny, nz, mt) {
              const p = into(g, [x, y, z]);
              Clay.tint(mt, lin('#a9d6e8'), 0.6 * Sculpt.step01(0.5, 1.0, Math.hypot(p[0], p[1])));
            },
          }),
          [0.98, 0.98, 0.18]
        );
      },
      'gum-leaves'() {
        const leaf = outline('M0 4C-26-22-22-78 8-112C28-72 24-24 0 4Z', 1 / U, 8),
          cx = 0,
          cy = 0.96,
          top = frame(f, 0, up, 0);
        solid(0.04);
        m.tube(f, mat('#7a5a43', { soft: 0.7 }), [
          [0, -1.15, 0, 0.09],
          [-0.08, 0.2, 0, 0.09],
          [0.06, 1.3 + up, 0, 0.075],
          [0.03, 2.3 + up, 0, 0.05],
        ]);
        for (const [i, [x, y, r, k, turn]] of [
          [0, 0.7, -58, 0.92, 24],
          [0.03, 1.1, 52, 0.95, -20],
          [0.06, 1.62, -34, 0.92, -26],
          [0.07, 1.88, 26, 0.98, 18],
        ].entries()) {
          const g = frame(
              frame(top, x, y, i % 2 ? 0.06 : -0.04, -r),
              0,
              0,
              0,
              0,
              turn,
              i % 2 ? 8 : -8
            ),
            o = frame(g, 0, cy * k, 0),
            leafC = mat('#5f9474', {
              soft: 0.42,
              spec: 0.8,
              skin: 0.5,
              paint(X, Y, Z, nx, ny, nz, mt, foot) {
                const p = into(o, [X, Y, Z]);
                Clay.tint(
                  mt,
                  lin('#a5cbb0'),
                  0.75 *
                    (1 - Sculpt.step01(0.02, 0.045 + foot, Math.abs(p[0] - 0.05 - 0.05 * p[1])))
                );
                Clay.tint(mt, lin('#3f6b57'), 0.5 * Sculpt.step01(0.15, -1.0, p[1]));
              },
            });
          solid(0);
          m.extrude(
            o,
            leafC,
            leaf.map(([a, b]) => [(a - cx) * k, (b - cy) * k]),
            0.055,
            0.04,
            { dome: -0.12 }
          );
        }
        for (const [x, y, z] of [
          [-0.42, 0.78, 0.2],
          [0.46, 0.62, 0.22],
        ]) {
          const o = frame(top, x, y, z);
          solid(0.02);
          m.ellipsoid(o, mat('#ffd98a', { soft: 0.5 }), [0.15, 0.15, 0.13]);
          const red = mat('#e2574f', { soft: 0.5, spec: 0.6 });
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * 6.2832;
            m.tube(o, red, [
              [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.02, 0.032],
              [Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0.12, 0.03],
              [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.14, 0.05],
            ]);
          }
        }
      },
      trophy() {
        const gold = mat('#f6b73c', { soft: 0.12, spec: 1.8 }),
          k = frame(f, 0, 1.18 + up, 0),
          low = Figure.drop(t.sp.hand);
        solid(0.1);
        m.cone(frame(f, 0, (up - low) / 2, 0), gold, 0.72 + (up + low) / 2, 0.22, 0.15, 0.05);
        m.cone(frame(f, 0, -0.68 - low, 0), gold, 0.12, 0.54, 0.42, 0.05);
        m.ellipsoid(frame(k, 0, -0.15, 0), gold, [0.66, 0.6, 0.66], { k: 0.2 });
        m.cone(frame(k, 0, 0.42, 0), gold, 0.62, 0.7, 0.98, 0.08, { k: 0.12 });
        m.cone(frame(k, 0, 0.8, 0), gold, 0.52, 0.62, 0.9, 0.05, { cut: true, k: 0.04 });
        for (const e of [-1, 1])
          m.tube(
            k,
            gold,
            [
              [e * 0.86, 0.78, 0, 0.1],
              [e * 1.52, 0.86, 0, 0.12],
              [e * 1.42, 0.02, 0, 0.12],
              [e * 0.58, -0.22, 0, 0.1],
            ],
            { k: 0.05 }
          );
        solid(0);
        m.cone(frame(f, 0, -0.98 - low, 0), gloss('#1b2036'), 0.2, 0.66, 0.58, 0.06);
        solid(0);
        // The cup opens upwards, so its side looks a little down and the star with it.
        m.extrude(frame(k, 0, 0.4, 0.86, 0, 0, 13), gloss('#fffdfa'), sparkShape(0.42), 0.1, 0.04, {
          dome: 0.02,
        });
      },
      megaphone() {
        const o = at(f, 0, 1.02 + up, 0),
          g = aim(o, unit(dir(WORLD, d * 0.86, 0.2, 0.5)), [0, 1, 0]),
          main = gloss(c.brand);
        solid(0.05);
        m.cone(frame(f, 0, up / 2, 0), gloss(c.deep), 0.87 + up / 2, 0.17, 0.17, 0.08);
        solid(0.06);
        m.cone(frame(g, 0, -0.62, 0), gloss(c.deep), 0.4, 0.24, 0.36, 0.08);
        m.cone(frame(g, 0, 0.18, 0), main, 0.55, 0.42, 0.52, 0.06, { k: 0.04 });
        solid(0);
        m.cone(frame(g, 0, 1.35, 0), main, 0.82, 0.52, 1.3, 0.05, { hollow: 0.05 });
        solid(0);
        m.ring(frame(g, 0, 2.16, 0, 0, 0, 90), gloss(c.on), 1.32, 0.12);
        solid(0);
        m.cone(frame(g, 0, 1.0, 0), mat(c.deep, { soft: 0.5 }), 0.26, 0.3, 0.46, 0.05);
      },
    }[st.prop];
    if (Q) Q();
    void J;
  }

  function both(t) {
    const { m, J, st, c, mat, gloss } = t,
      f = J.both,
      solid = m.solid;
    ({
      book() {
        const cover = gloss(c.brand, { soft: 0.4 }),
          page = mat('#fffdfa', { soft: 0.8, spec: 0.2 });
        for (const d of [-1, 1]) {
          const w = frame(f, 0, 0.1, 0.12, 0, d * 17, 0);
          solid(0.05);
          m.box(frame(w, d * 1.0, 0, 0), cover, [1.0, 1.42, 0.08], 0.07);
          solid(0);
          m.box(frame(w, d * 0.95, 0.02, -0.2), page, [0.9, 1.33, 0.13], 0.1);
          if (d < 0) {
            solid(0);
            m.extrude(frame(w, d * 1.0, 0, 0.08), gloss(c.on), sparkShape(0.5), 0.06, 0.04, {
              dome: 0.04,
            });
          }
        }
        solid(0);
        m.box(frame(f, 0, 0.1, 0.12), gloss(c.deep, { soft: 0.4 }), [0.16, 1.43, 0.12], 0.1);
      },
      laptop() {
        const b = frame(f, 0, -0.42, 0, 0, 0, 0),
          lid = frame(b, 0, 0.08, 0.5, 0, 0, 13),
          main = gloss(c.brand, { soft: 0.3 });
        solid(0);
        m.box(frame(b, 0, 0, -0.55), main, [2.0, 0.1, 1.1], 0.09);
        solid(0);
        m.box(frame(b, 0, 0.09, -0.5), mat(c.deep, { soft: 0.5 }), [1.7, 0.04, 0.6], 0.03);
        solid(0);
        m.box(frame(lid, 0, 1.22, 0), main, [2.0, 1.26, 0.09], 0.085);
        solid(0);
        m.box(
          frame(lid, 0, 1.24, -0.07),
          mat('#e6f3ff', { soft: 0.2, fill: 0.35 }),
          [1.8, 1.06, 0.04],
          0.03
        );
        solid(0);
        m.extrude(frame(lid, 0, 1.25, 0.09), gloss(c.on), sparkShape(0.52), 0.05, 0.04, {
          dome: 0.04,
        });
      },
      heart() {
        solid(0);
        m.extrude(
          frame(f, 0, 0.1, 0.15),
          mat('#e0506f', { soft: 0.12, spec: 1.6, skin: 0.4 }),
          heartShape(1.55),
          0.62,
          0.42,
          { dome: 0.28 }
        );
      },
      gift() {
        const main = gloss(c.brand, { soft: 0.4 }),
          bow = gloss(c.on, { soft: 0.35 });
        solid(0);
        m.box(frame(f, 0, -0.2, 0), main, [1.32, 0.98, 1.1], 0.1);
        solid(0);
        m.box(frame(f, 0, 0.92, 0), gloss(c.lit, { soft: 0.4 }), [1.44, 0.26, 1.22], 0.1);
        solid(0);
        m.box(frame(f, 0, 0.02, 0), bow, [0.25, 1.22, 1.25], 0.05);
        m.box(frame(f, 0, 0.02, 0), bow, [1.47, 1.22, 0.25], 0.05);
        solid(0.08);
        for (const d of [-1, 1])
          m.tube(
            frame(f, 0, 1.24, 0),
            bow,
            [
              [0, 0.1, 0, 0.12],
              [d * 0.55, 0.75, 0.05, 0.19],
              [d * 1.05, 0.62, 0.1, 0.2],
              [d * 0.72, 0.12, 0.12, 0.17],
              [0, 0.1, 0.05, 0.12],
            ],
            { k: 0.04 }
          );
        m.ellipsoid(frame(f, 0, 1.4, 0.06), bow, [0.24, 0.2, 0.2]);
      },
      sign() {
        solid(0);
        m.box(f, gloss(c.brand, { soft: 0.4 }), [2.62, 1.4, 0.12], 0.11);
        solid(0);
        m.box(
          frame(f, 0, 0, 0.09),
          mat('#fffaf0', { soft: 0.5, spec: 0.35, fill: 0.3 }),
          [2.36, 1.14, 0.08],
          0.06
        );
      },
    })[st.prop]?.();
    // The hands close round the edge themselves (figure.js).
  }

  /** Where a line from inside the head leaves it, in the head's own frame, and `lift` beyond. */
  function out(sp, from, d, lift) {
    const u = unit(d);
    let s = 0;
    for (const [x, y, z, a, b, c] of sp.skull) {
      const o = [(from[0] - x) / a, (from[1] - y) / b, (from[2] - z) / c],
        v = [u[0] / a, u[1] / b, u[2] / c],
        A = v[0] ** 2 + v[1] ** 2 + v[2] ** 2,
        B = o[0] * v[0] + o[1] * v[1] + o[2] * v[2],
        C = o[0] ** 2 + o[1] ** 2 + o[2] ** 2 - 1,
        D = B * B - A * C;
      if (D > 0) s = Math.max(s, (-B + Math.sqrt(D)) / A);
    }
    return from.map((v, i) => v + u[i] * (s + lift));
  }

  /** The arm of Tako's microphone. It follows the cheek round from the cup, clear of the skin, and ends below the corner of the widest mouth. */
  function boom(sp, face) {
    const tip = [-1.36, sp.mouth.y - 0.66],
      end = unit([tip[0], tip[1] + 0.3, face.z(...tip)]),
      go = unit([-1, -0.12, 0.12]);
    return Array.from({ length: 9 }, (_, i) => {
      const k = i / 8,
        v = unit([0, 1, 2].map((j) => go[j] * (1 - k) + end[j] * k));
      return out(sp, [0, -0.3, 0], [v[0], v[1] - 0.16 * Math.sin(Math.PI * k), v[2]], 0.34);
    });
  }

  function wear(t, eyes) {
    const { m, J, sp, st, c, mat, gloss } = t,
      H = J.head,
      w = st.wear,
      solid = m.solid,
      main = gloss(c.brand);
    if (w === 'glasses' || w === 'sunglasses') {
      const R = sp.eye.r * 1.3,
        rim = [
          [-1, -0.52],
          [-0.42, -0.94],
          [0.42, -0.94],
          [1, -0.52],
          [0.94, 0.44],
          [0.36, 0.96],
          [-0.36, 0.96],
          [-0.94, 0.44],
        ].map(([x, y]) => [x * R, -y * R]),
        loop = Clay.flatten(Trace.through(rim.map(([x, y]) => [x * 100, -y * 100])), 3).map(
          ([x, y]) => [x / 100, -y / 100]
        );
      const fr = eyes.map((e) => frame(e.f, 0, 0, e.R * 1.02));
      for (const g of fr) {
        solid(0);
        const P = [...loop, loop[0]];
        m.tube(
          g,
          main,
          P.map(([x, y]) => [x, y, 0, 0.105])
        );
        if (w === 'sunglasses') {
          solid(0);
          m.extrude(
            frame(g, 0, 0, -0.03),
            mat('#0b0e18', {
              soft: 0.03,
              spec: 1.5,
              paint(x, y, z, nx, ny, nz, mt, foot) {
                const p = into(g, [x, y, z]),
                  u = p[0] * 0.8 - p[1] * 0.6 + R * 0.34;
                Clay.tint(
                  mt,
                  lin('#8fa6cf'),
                  0.55 *
                    Math.max(
                      1 - Sculpt.step01(R * 0.2 - foot, R * 0.2 + foot, Math.abs(u)),
                      1 - Sculpt.step01(R * 0.05 - foot, R * 0.05 + foot, Math.abs(u - R * 0.36))
                    )
                );
              },
            }),
            loop,
            0.24,
            0.03,
            { dome: 0.14 }
          );
        }
      }
      const l = into(H, at(fr[0], R * 0.96, 0.16, 0)),
        r = into(H, at(fr[1], -R * 0.96, 0.16, 0));
      solid(0.04);
      m.tube(H, main, [
        [...l, 0.095],
        [0, (l[1] + r[1]) / 2 + 0.14, Math.max(l[2], r[2]) + 0.12, 0.1],
        [...r, 0.095],
      ]);
      for (const e of eyes) {
        const g = fr[e.i],
          o = into(H, at(g, e.d * R * 0.98, 0.18, 0)),
          q = [0.95, 0.35, -0.3].map((z) => {
            const p = out(sp, [0, o[1], z], [e.d, 0, 0], 0.03);
            return [
              Math.max(Math.abs(p[0]), z > 0.9 ? Math.abs(o[0]) : 0) * e.d,
              o[1] + 0.02,
              z,
              0.085,
            ];
          });
        solid(0.04);
        m.tube(H, main, [
          [...o, 0.095],
          ...q.map((p, n) => [p[0] - e.d * [0, 0.05, 0.2][n], p[1], p[2], p[3]]),
        ]);
      }
    }
    const top = Things.crown(sp, J),
      k = sp.hat;
    if (w === 'cap') {
      const f = frame(top, 0, -0.42, 0, 0, 0, -9),
        a = k * 1.12,
        seam = lin(c.deep);
      solid(0.06);
      m.ellipsoid(
        f,
        mat(c.brand, {
          soft: 0.55,
          spec: 0.6,
          fill: 0.06,
          paint(x, y, z, nx, ny, nz, mt, foot) {
            const p = into(f, [x, y, z]),
              an = Math.atan2(p[0], p[2]) * 3,
              r = Math.hypot(p[0], p[2]);
            Clay.tint(
              mt,
              seam,
              0.7 * (1 - Sculpt.step01(0.02, 0.03 + foot, Math.abs(Math.sin(an) / 3) * r))
            );
          },
        }),
        [a, k * 0.98 + 0.3, a]
      );
      m.half(frame(f, 0, -0.05, 0), { k: 0.06 });
      // The brim is a slice of a shell, so it bows over the brow with one clean edge.
      const peak = gloss(c.lit, { soft: 0.42 }),
        br = [a * 0.9, 0.5, a * 1.02],
        at0 = (y) => frame(f, 0, y, a * 0.78, 0, 0, 14);
      solid(0.02);
      m.ellipsoid(at0(-0.22), peak, br);
      m.ellipsoid(at0(-0.37), peak, [br[0] * 1.02, br[1], br[2] * 1.02], { cut: 1 });
      solid(0);
      m.ellipsoid(frame(f, 0, k * 0.98 + 0.3, 0), gloss(c.deep, { soft: 0.5 }), [0.2, 0.12, 0.2]);
      solid(0);
      const y = (k * 0.98 + 0.3) * 0.52,
        z = a * Math.sqrt(1 - 0.52 ** 2);
      m.extrude(frame(f, 0, y, z - 0.03, 0, 0, -32), gloss(c.on), sparkShape(0.46), 0.07, 0.04, {
        dome: 0.02,
      });
    }
    if (w === 'beanie') {
      const f = frame(top, 0, -0.5, -0.05, 0, 0, -4),
        a = k * 1.16,
        h = k * 0.95 + 0.42,
        rib = (n, col, deep) =>
          mat(col, {
            soft: 0.8,
            spec: 0.3,
            fill: 0.06,
            paint(x, y, z, nx, ny, nz, mt) {
              const p = into(f, [x, y, z]);
              Clay.tint(
                mt,
                lin(deep),
                0.4 * Sculpt.step01(0.55, 1, 0.5 + 0.5 * Math.cos(Math.atan2(p[0], p[2]) * n))
              );
            },
          });
      solid(0.04);
      m.ellipsoid(f, rib(26, c.brand, c.deep), [a, h, a]);
      m.half(frame(f, 0, -0.05, 0), { k: 0.06 });
      solid(0);
      m.ring(frame(f, 0, 0.12, 0, 0, 0, 90), rib(30, c.lit, c.brand), a * 1.0, 0.27, {
        squash: 1.25,
      });
      const pom = mat(c.on, { soft: 0.9, spec: 0.2, fill: 0.08 });
      solid(0.07);
      for (let i = 0; i < 34; i++) {
        const v = 1 - (2 * (i + 0.5)) / 34,
          q = Math.sqrt(1 - v * v),
          g = i * 2.39996;
        m.ellipsoid(
          frame(f, 0.36 * q * Math.cos(g), h + 0.34 + 0.36 * v, 0.36 * q * Math.sin(g)),
          pom,
          [0.17, 0.17, 0.17]
        );
      }
    }
    if (w === 'party-hat') {
      const a = Math.min(k, 1.5) * 0.86,
        h = a * 2.15,
        f = frame(top, 0, -0.34, 0, -4, 0, -3),
        band = lin(c.on);
      solid(0);
      m.cone(
        frame(f, 0, h / 2, 0),
        mat(c.brand, {
          soft: 0.45,
          spec: 0.7,
          fill: 0.05,
          paint(x, y, z, nx, ny, nz, mt, foot) {
            const p = into(f, [x, y, z]),
              an = Math.atan2(p[0], p[2]),
              u = ((((p[1] / h) * 2.6 + an / 6.2832) % 1) + 1) % 1;
            Clay.tint(mt, band, 1 - Sculpt.step01(0.16 - foot, 0.16 + foot, Math.abs(u - 0.5)));
          },
        }),
        h / 2 + 0.05,
        a,
        0.07,
        0.04
      );
      const white = mat('#fffdfa', { soft: 0.8, spec: 0.3, fill: 0.1 }),
        gold = mat('#ffcb57', { soft: 0.8, spec: 0.3, fill: 0.08 });
      solid(0.08);
      for (let i = 0; i < 15; i++) {
        const u = (i / 15) * 6.2832;
        m.ellipsoid(frame(f, Math.sin(u) * a, 0.02, Math.cos(u) * a), white, [0.23, 0.21, 0.23]);
      }
      solid(0.07);
      for (let i = 0; i < 26; i++) {
        const v = 1 - (2 * (i + 0.5)) / 26,
          q = Math.sqrt(1 - v * v),
          g = i * 2.39996;
        m.ellipsoid(
          frame(f, 0.26 * q * Math.cos(g), h + 0.14 + 0.26 * v, 0.26 * q * Math.sin(g)),
          gold,
          [0.15, 0.15, 0.15]
        );
      }
    }
    if (w === 'graduate') {
      const a = k * 0.98,
        f = frame(top, 0, -0.3, 0, 0, 0, -3),
        cloth = mat(c.lit === '#ffffff' ? '#5d6995' : '#262d47', { soft: 0.7, spec: 0.45 }), // lighter on a dark coat
        gold = gloss(c.brand, { soft: 0.4 }),
        half = a * 1.12;
      solid(0.05);
      m.cone(frame(f, 0, 0.28, 0), cloth, 0.62, a * 1.02, a * 0.94, 0.08);
      solid(0);
      m.box(frame(f, 0, 0.95, 0, 0, 45, 0), cloth, [half, 0.09, half], 0.07);
      solid(0);
      m.ellipsoid(frame(f, 0, 1.06, 0), gold, [0.18, 0.1, 0.18]);
      const e = half * 1.12;
      solid(0.03);
      m.tube(f, gold, [
        [0, 1.09, 0, 0.055],
        [e * 0.6, 1.11, e * 0.28, 0.055],
        [e * 1.0, 1.03, e * 0.5, 0.055],
        [e * 1.04, 0.5, e * 0.54, 0.055],
        [e * 1.04, 0.05, e * 0.54, 0.055],
      ]);
      m.ellipsoid(frame(f, e * 1.04, 0.05, e * 0.54), gold, [0.15, 0.15, 0.15]);
      m.cone(frame(f, e * 1.04, -0.32, e * 0.54), gold, 0.34, 0.2, 0.1, 0.05);
    }
    if (w === 'headphones' || sp.tako) {
      const z = 0.3,
        band = [];
      for (let a = -88; a <= 88; a += 16)
        band.push([
          ...out(
            sp,
            [0, -0.1, z],
            [Math.sin(a * RAD), Math.cos(a * RAD), 0],
            0.16 + (sp.curl ? 0.5 + 0.42 * Math.sin(a * RAD) ** 4 : 0)
          ),
          0.16,
        ]);
      solid(0.05);
      m.tube(H, gloss(c.brand), band);
      for (const d of [-1, 1]) {
        const p = out(
            sp,
            [0, -0.15, z],
            [d, -0.04, 0],
            0.16 + (sp.ears.kind === 'drop' ? 0.92 : 0)
          ),
          g = frame(frame(H, p[0], p[1], p[2], 0, d * -10, 0), 0, 0, 0, 90, 0, 0);
        solid(0.04);
        m.cone(g, mat('#1b2036', { soft: 0.75, spec: 0.4 }), 0.26, 0.74, 0.74, 0.2);
        solid(0.04);
        m.cone(frame(g, 0, -d * 0.26, 0), main, 0.2, 0.72, 0.72, 0.16);
        solid(0);
        m.cone(frame(g, 0, -d * 0.46, 0), gloss(c.lit), 0.05, 0.36, 0.36, 0.03);
      }
      if (sp.tako) {
        const arm = boom(sp, t.face).map((q) => [...q, 0.085]);
        solid(0.03);
        m.tube(H, gloss(c.lit), arm);
        solid(0);
        m.ellipsoid(frame(H, ...arm[8].slice(0, 3), 0, 18, 0), main, [0.32, 0.22, 0.22]);
      }
    }
    if (w === 'scarf' || w === 'bandana' || w === 'bow-tie' || w === 'cape') neckwear(t, main);
  }

  /** What goes round the neck lies on the skin as Figure.drape feels it: over the shoulders, with the arms coming out from under. */
  function neckwear(t, main) {
    const { m, J, sp, st, c, mat, gloss } = t,
      w = st.wear,
      solid = m.solid,
      C = J.chest,
      D = Figure.drape(J, t.F),
      ring = (q, mt, r, o) => {
        const p = q.map((v) => [v[0], v[1], v[2], r]);
        p.push(p[0], p[1]);
        m.tube(C, mt, p, o);
      },
      half = (pl, k) => m.half(aim(at(C, ...pl.o), dir(C, ...pl.n), [0.1, 0.2, 1]), { k });
    if (w === 'scarf') {
      const knit = mat(c.brand, {
          soft: 0.85,
          spec: 0.25,
          fill: 0.06,
          paint(x, y, z, nx, ny, nz, mt) {
            const p = into(C, [x, y, z]);
            Clay.tint(
              mt,
              lin(c.deep),
              0.34 * Sculpt.step01(0.3, 1, Math.sin(Math.atan2(p[0], p[2]) * 34))
            );
          },
        }),
        ends = mat(c.brand, {
          soft: 0.85,
          spec: 0.25,
          fill: 0.06,
          paint(x, y, z, nx, ny, nz, mt, foot) {
            const p = into(C, [x, y, z]);
            for (const s of [-1.42, -1.74])
              Clay.tint(mt, lin(c.on), 1 - Sculpt.step01(0.085, 0.095 + foot, Math.abs(p[1] - s)));
          },
        }),
        wool = mat(c.on, { soft: 0.9, spec: 0.15, fill: 0.06 }),
        { high, low, tail, knot } = Things.scarf(sp, D),
        end = tail[3];
      solid(0.1);
      ring(high, knit, 0.34);
      solid(0.1);
      ring(low, knit, 0.34);
      // One end comes out from under the loop and hangs down the chest: flat, so two cords side by side.
      solid(0.18);
      for (const e of [-1, 1])
        m.tube(
          C,
          ends,
          tail.map(([x, y, z, r]) => [x + e * r * 0.48, y, z, r * 0.54])
        );
      solid(0.1);
      for (const e of [-0.42, -0.21, 0, 0.21, 0.42])
        m.tube(C, wool, [
          [end[0] + e, -2.12, end[2] - 0.02, 0.12],
          [end[0] + e * 1.1, -2.36, end[2] - 0.02, 0.13],
          [end[0] + e * 1.2, -2.56, end[2] - 0.04, 0.07],
        ]);
      solid(0.05);
      m.tube(C, knit, knot);
    }
    if (w === 'bandana') {
      const on = lin(c.on),
        cloth = mat(c.brand, {
          soft: 0.75,
          spec: 0.35,
          fill: 0.06,
          paint(x, y, z, nx, ny, nz, mt, foot) {
            const p = into(C, [x, y, z]),
              v = p[1] / 0.4,
              u = (Math.atan2(p[0], p[2]) * sp.rc) / 0.5 + (Math.round(v) % 2 ? 0.5 : 0);
            Clay.tint(
              mt,
              on,
              1 -
                Sculpt.step01(
                  0.09 - foot,
                  0.09 + foot,
                  Math.hypot((u - Math.round(u)) * 0.5, (v - Math.round(v)) * 0.4)
                )
            );
          },
        }),
        { sides, roll, folds, knot } = Things.bandana(sp, D);
      solid(0.05);
      D.copy(m, cloth, D.wool + 0.08);
      for (const p of folds) m.tube(C, cloth, p, { k: 0.16 });
      for (const p of sides) half(p, 0.05);
      solid(0.06);
      ring(roll, cloth, 0.17);
      solid(0.05);
      m.ellipsoid(frame(C, ...knot), cloth, [0.26, 0.24, 0.2]);
      for (const d of [-1, 1])
        m.tube(C, cloth, [
          [knot[0], knot[1], knot[2], 0.13],
          [d * 0.42, knot[1] - 0.12, knot[2] - 0.12, 0.17],
          [d * 0.72, knot[1] - 0.52, knot[2] - 0.08, 0.07],
        ]);
    }
    if (w === 'bow-tie') {
      const { band, bow } = Things.bowTie(sp, D),
        f = frame(C, ...bow),
        silk = gloss(c.brand, { soft: 0.4 });
      solid(0.02);
      ring(band, gloss(c.deep, { soft: 0.45 }), 0.13);
      solid(0.06);
      for (const d of [-1, 1]) {
        const g = frame(f, d * 0.62, 0, 0.02, 0, d * 12, 0);
        m.extrude(
          g,
          silk,
          outline(Things.WING).map(([x, y]) => [x * d - d * 0.62, y]),
          0.25,
          0.17,
          { dome: 0.06 }
        );
        // Two creases run out from the knot.
        for (const [y, l] of [
          [0.14, 0.34],
          [-0.13, 0.28],
        ])
          m.tube(
            g,
            silk,
            [
              [-d * 0.46, y * 0.5, 0.3, 0.03],
              [-d * 0.2, y * 0.9, 0.28, 0.045],
              [d * (l - 0.2), y * 1.5, 0.27, 0.01],
            ],
            { cut: true, k: 0.1 }
          );
      }
      solid(0);
      m.box(frame(f, 0, 0, 0.08), silk, [0.23, 0.3, 0.27], 0.16);
    }
    if (w === 'cape') {
      const cloth = mat(c.brand, { soft: 0.6, spec: 0.5, fill: 0.05 }),
        { sides, ends, clasp } = Things.yoke(sp, D);
      // Over the shoulders the cape is a second skin; down the back it is a sheet with folds.
      solid(0.08);
      D.copy(m, cloth, D.wool * 1.3 + 0.1);
      for (const p of [...sides, ...ends]) half(p, 0.06);
      const strips = Figure.cloak(J, t.F, D);
      strips.forEach((p) =>
        m.tube(
          WORLD,
          cloth,
          p.map((q, i) => [...q, [0.16, 0.18, 0.18, 0.15][i]]),
          { k: 0.26 }
        )
      );
      solid(0);
      m.ellipsoid(
        frame(C, ...clasp),
        mat('#ffcb57', { soft: 0.15, spec: 1.6 }),
        [0.27, 0.27, 0.15]
      );
    }
  }

  /** Marks stand on a board that faces the viewer, about the middle of the head. */
  function marks(t, items) {
    const { m, st, J, sp, mat, gloss } = t,
      AIR = st.whole ? { fine: 1, part: 0 } : { fine: 1 }, // marks throw no shadow on the face
      cam = st.cam;
    if (!cam || !items.length) return;
    const o = [J.head[9], J.head[10], J.head[11]],
      board = [...cam.R, ...cam.U, ...cam.D, ...o];
    for (const q of items) {
      const f = frame(board, q.x * cam.m, q.y, q.front ? sp.c * 0.95 : 0.4, -q.r * cam.m),
        k = q.s,
        col = gloss(q.c, { soft: 0.14, spec: 1.3, fill: 0.14 }),
        rod = (pts, r) =>
          m.tube(
            f,
            col,
            pts.map(([x, y, w]) => [x * k, y * k, 0, (w || r) * k])
          );
      ({
        spark() {
          m.solid(0, AIR);
          m.extrude(f, col, sparkShape(0.86 * k), 0.17 * k, 0.09 * k, { dome: 0.1 * k });
        },
        heart() {
          m.solid(0, AIR);
          m.extrude(f, col, heartShape(0.72 * k), 0.3 * k, 0.2 * k, { dome: 0.14 * k });
        },
        question() {
          m.solid(0.02, AIR);
          rod(
            [
              [-0.46, 0.4],
              [-0.42, 0.9],
              [0.05, 1.04],
              [0.5, 0.82],
              [0.46, 0.32],
              [0.08, 0.06],
              [0.02, -0.38],
            ],
            0.17
          );
          m.solid(0, AIR);
          m.ellipsoid(frame(f, 0.02 * k, -0.86 * k, 0), col, [0.22 * k, 0.22 * k, 0.22 * k]);
        },
        bang() {
          m.solid(0, AIR);
          rod([
            [0, 0.92, 0.28],
            [0, 0.3, 0.22],
            [0, -0.3, 0.14],
          ]);
          m.solid(0, AIR);
          m.ellipsoid(frame(f, 0, -0.82 * k, 0), col, [0.24 * k, 0.24 * k, 0.24 * k]);
        },
        note() {
          m.solid(0.04, AIR);
          m.ellipsoid(frame(f, -0.12 * k, -0.56 * k, 0, 18), col, [0.33 * k, 0.25 * k, 0.2 * k]);
          rod(
            [
              [0.14, -0.5],
              [0.14, 0.05],
              [0.14, 0.62],
            ],
            0.08
          );
          rod(
            [
              [0.14, 0.62],
              [0.44, 0.4],
              [0.52, 0.02],
            ],
            0.085
          );
        },
        notes() {
          m.solid(0.05, AIR);
          for (const [x, y] of [
            [-0.56, -0.62],
            [0.42, -0.38],
          ]) {
            m.ellipsoid(frame(f, x * k, y * k, 0, 16), col, [0.34 * k, 0.26 * k, 0.2 * k]);
            rod(
              [
                [x + 0.25, y + 0.02],
                [x + 0.25, y + 0.6],
                [x + 0.25, y + 1.2],
              ],
              0.085
            );
          }
          rod(
            [
              [-0.31, 0.54],
              [0.18, 0.66],
              [0.67, 0.78],
            ],
            0.16
          );
        },
        drop() {
          m.solid(0.1, AIR);
          rod([
            [0, 0.78, 0.03],
            [0, 0.3, 0.2],
            [0, -0.22, 0.48],
          ]);
        },
        zed() {
          m.solid(0.02, AIR);
          for (const [a, b] of [
            [
              [-0.4, 0.4],
              [0.4, 0.4],
            ],
            [
              [0.4, 0.4],
              [-0.4, -0.4],
            ],
            [
              [-0.4, -0.4],
              [0.4, -0.4],
            ],
          ])
            rod([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b], 0.14);
        },
        bulb() {
          const glass = gloss('#f9c44f', { fill: 0.42, spec: 1.6, soft: 0.08 });
          m.solid(0.25, AIR);
          m.ellipsoid(frame(f, 0, 0.12 * k, 0), glass, [0.94 * k, 0.94 * k, 0.94 * k]);
          m.cone(frame(f, 0, -0.76 * k, 0), glass, 0.34 * k, 0.45 * k, 0.6 * k, 0.08);
          for (const y of [-1.16, -1.4]) {
            m.solid(0, AIR);
            m.cone(
              frame(f, 0, y * k, 0),
              mat('#8b93a6', { soft: 0.2, spec: 1.3 }),
              0.12 * k,
              0.41 * k,
              0.43 * k,
              0.1 * k
            );
          }
          for (let i = 0; i < 5; i++) {
            const a = i * 45 * RAD,
              x = Math.cos(a),
              y = Math.sin(a);
            m.solid(0, AIR);
            m.tube(
              f,
              glass,
              [1.34, 1.55, 1.75].map((r) => [x * r * k, (0.12 + y * r) * k, 0, 0.085 * k])
            );
          }
        },
        dot() {
          m.solid(0, AIR);
          m.cone(frame(f, 0, 0, 0, 0, 25, 70), col, 0.07, 0.24 * k, 0.24 * k, 0.05);
        },
        chip() {
          m.solid(0, AIR);
          m.box(frame(f, 0, 0, 0, 0, 35, 20), col, [0.3 * k, 0.17 * k, 0.06], 0.04);
        },
        curl() {
          m.solid(0, AIR);
          m.tube(f, col, [
            [-0.4 * k, -0.1 * k, 0, 0.08],
            [-0.13 * k, 0.2 * k, 0.08, 0.08],
            [0.13 * k, -0.2 * k, -0.08, 0.08],
            [0.4 * k, 0.1 * k, 0, 0.08],
          ]);
        },
      })[q.kind]();
    }
  }
  return { held, both, wear, marks, out, boom };
})();

// ── the page ─────────────────────────────────────────────────────────────────
// Turns the tool's inputs into a posed figure, and sets the figure, its words and its backdrop on a canvas of
// any shape. The flat drawing and the 3D picture share the same measures, so changing medium keeps the layout.
const Page = (() => {
  const { S, GROUND } = Flat,
    { at, dir, clamp01 } = Sculpt,
    n1 = Trace.n1,
    num = (x, d) => (Number.isFinite(+x) && x !== '' && x != null ? +x : d),
    given = (x) => (x && x !== 'pose' ? x : ''),
    escapeText = (t) =>
      t
        .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '')
        .replace(/[&<>"']/g, (ch) => '&#' + ch.charCodeAt(0) + ';');

  // ── words ──────────────────────────────────────────────────────────────────
  // How wide Outfit Bold sets each letter from space to tilde, in fiftieths of the size.
  const WIDE =
    '+/8B?CD-119=/804B4==?=>;=>//===:GEACG@?HE0<D=LFI@JB>ADESEC?2428:1??:?<7>>./<.M>>??785<<H<<9202=';
  const FULL =
    /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]/;
  const LETTERS =
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
      : null;
  const split = (t) => (LETTERS ? [...LETTERS.segment(t)].map((s) => s.segment) : Array.from(t));
  function wide(ch) {
    const c = ch.codePointAt(0);
    if (c >= 32 && c < 127) return (WIDE.charCodeAt(c - 32) - 33) / 50;
    if (c > 0xffff || /\p{Extended_Pictographic}/u.test(ch)) return 1.25;
    if (FULL.test(ch)) return 1;
    return /\p{Lu}/u.test(ch) ? 0.76 : 0.62;
  }
  const long = (t) => split(t).reduce((a, ch) => a + wide(ch), 0);
  /** Break words into the lines that let them be set largest inside w by h, never larger than `most`. `pad` is the room round them, in letter heights. */
  function set(text, w, h, most, pad = 0, lead = 1.14) {
    const bits = [];
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const chars = split(word);
      // Scripts without spaces may break between any two characters, and so may a very long word.
      const parts = chars.some((ch) => FULL.test(ch))
        ? chars
        : chars.length > 24
          ? chars.reduce((a, ch, i) => (i % 8 ? (a[a.length - 1] += ch) : a.push(ch), a), [])
          : [word];
      parts.forEach((t, i) =>
        bits.push({
          t,
          w: long(t),
          gap: i ? 0 : 0.2,
          cut: parts.length > 1 && i < parts.length - 1 && /\p{L}$/u.test(t) && !FULL.test(t),
        })
      );
    }
    const fill = (max) => {
      const rows = [];
      let row = '',
        l = 0,
        last = null;
      for (const b of bits) {
        if (row && l + b.gap + b.w > max + 1e-6) {
          rows.push(last.cut ? [row + '-', l + 0.3] : [row, l]);
          row = b.t;
          l = b.w;
        } else {
          row += (row && b.gap ? ' ' : '') + b.t;
          l += (l ? b.gap : 0) + b.w;
        }
        last = b;
      }
      if (row) rows.push([row, l]);
      return rows;
    };
    let best = null;
    const whole = bits.reduce((a, b) => a + b.w + b.gap, 0),
      least = Math.max(0.1, ...bits.map((b) => b.w));
    for (let n = 1; n <= 8; n++) {
      let lo = Math.max(least, whole / n - 1),
        hi = whole;
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        if (fill(mid).length <= n) hi = mid;
        else lo = mid;
      }
      const rows = fill(hi),
        l = Math.max(...rows.map((r) => r[1])),
        size = Math.min(most, w / (l + pad), h / (rows.length * lead));
      if (!best || size > best.size * 1.05)
        best = {
          rows: rows.map((r) => r[0]),
          size,
          w: l * size,
          h: rows.length * size * lead,
          lead: size * lead,
        };
    }
    return best;
  }
  const line = (t, x, y, size, c, face) =>
    '<text x="' +
    n1(x) +
    '" y="' +
    n1(y) +
    '" text-anchor="middle" fill="' +
    c +
    '" font-family="' +
    face +
    '" font-size="' +
    n1(size) +
    '" font-weight="700">' +
    escapeText(t) +
    '</text>';
  /** Rows of words about a middle. Capitals are 0.7 of the size, so that is what gets centred. */
  const rowsOf = (q, x, y, c, face) =>
    q.rows
      .map((t, i) =>
        line(t, x, y + (i - (q.rows.length - 1) / 2) * q.lead + q.size * 0.35, q.size, c, face)
      )
      .join('');
  /** Words for the board of a sign, in the board's own measures. */
  function onSign(text, face, flip) {
    if (!text) return '';
    const art = rowsOf(set(text, 228, 104, 62, 0, 1.08), 0, -2, '#202435', face);
    return flip ? '<g transform="scale(-1 1)">' + art + '</g>' : art;
  }

  // ── a speech bubble ────────────────────────────────────────────────────────
  const xy = (x, y) => n1(x) + ' ' + n1(y);
  /** A bubble round words, with its middle at x, y and pointing at `tip`. `side` is where the tail leaves. */
  function bubble(q, kind, x, y, w, h, tip, side, fill, ink, face) {
    const u = q.size,
      x0 = x - w / 2,
      x1 = x + w / 2,
      y0 = y - h / 2,
      y1 = y + h / 2;
    let art = '';
    // Where the tail meets the bubble: under it, or on the side that faces the figure.
    const low = side === 'down',
      root = low
        ? [Math.max(x0 + u * 1.1, Math.min(x1 - u * 1.1, x + (tip[0] - x) * 0.45)), y1]
        : [side === 'left' ? x0 : x1, Math.max(y0 + u * 0.8, Math.min(y1 - u * 0.8, tip[1]))],
      d = [tip[0] - root[0], tip[1] - root[1]],
      half = Math.min(u * 0.5, h * 0.22);
    if (kind === 'thought') {
      // A cloud: even bumps round a rounded box.
      const r = Math.min(h / 2, u * 1.3),
        X = w / 2 - r,
        Y = h / 2 - r,
        round = 2 * Math.PI * r + 4 * X + 4 * Y,
        n = Math.max(8, Math.round(round / (u * 1.25))),
        pts = Array.from({ length: n }, (_, i) => {
          let s = ((i + 0.5) / n) * round;
          for (const [lx, ly, dx, dy, a] of [
            [-X, -Y - r, 1, 0, -90],
            [X + r, -Y, 0, 1, 0],
            [X, Y + r, -1, 0, 90],
            [-X - r, Y, 0, -1, 180],
          ]) {
            const l = dx ? 2 * X : 2 * Y;
            if (s <= l) return [x + lx + dx * s, y + ly + dy * s];
            s -= l;
            const arc = (Math.PI / 2) * r;
            if (s <= arc) {
              const t = (a * Math.PI) / 180 + s / r,
                turn = a === -90 ? [X, -Y] : a === 0 ? [X, Y] : a === 90 ? [-X, Y] : [-X, -Y];
              return [x + turn[0] + r * Math.cos(t), y + turn[1] + r * Math.sin(t)];
            }
            s -= arc;
          }
          return [x - X, y - Y - r];
        });
      const gap = round / n;
      art =
        '<path fill="' +
        fill +
        '" d="M' +
        xy(...pts[0]) +
        pts
          .map(
            (_, i) =>
              'A' + n1(gap * 0.58) + ' ' + n1(gap * 0.58) + ' 0 0 1 ' + xy(...pts[(i + 1) % n])
          )
          .join('') +
        'Z"/>';
      const b = low ? [root[0], y1 + u * 0.3] : [root[0] + Math.sign(d[0]) * u * 0.3, root[1]],
        e = [tip[0] - b[0], tip[1] - b[1]],
        L = Math.hypot(...e);
      for (const [t, k] of [
        [0.34, 0.3],
        [0.72, 0.2],
        [1, 0.13],
      ])
        art +=
          '<circle cx="' +
          n1(b[0] + e[0] * t) +
          '" cy="' +
          n1(b[1] + e[1] * t) +
          '" r="' +
          n1(Math.min(u * k, L * k * 0.9)) +
          '" fill="' +
          fill +
          '"/>';
    } else if (kind === 'shout') {
      // A burst: points all the way round, and one long one that reaches for the speaker.
      const n = Math.max(14, 2 * Math.round((w + h) / (u * 1.5))),
        pts = [],
        jag = [1, 0.72, 0.92, 0.66, 1.04, 0.78];
      const rim = (a, k) => {
        const c = Math.cos(a),
          s = Math.sin(a),
          e = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2);
        return [x + c * e * (w / 2 + k), y + s * e * (h / 2 + k)];
      };
      const want = Math.atan2(root[1] - y, (root[0] - x) * (h / w)),
        near = Math.round(((want + Math.PI * 2) / (Math.PI * 2)) * n) % n;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          b = ((i + 0.5) / n) * Math.PI * 2;
        pts.push(i === near ? tip : rim(a, u * 0.42 * jag[i % 6]), rim(b, -u * 0.14));
      }
      art =
        '<path fill="' +
        fill +
        '" stroke="' +
        fill +
        '" stroke-width="' +
        n1(u * 0.14) +
        '" stroke-linejoin="round" d="M' +
        pts.map((p) => xy(...p)).join('L') +
        'Z"/>';
    } else {
      const r = Math.min(h / 2, u * 1.05),
        c = r * 0.45;
      const tail = low
        ? 'H' +
          n1(root[0] + half) +
          'Q' +
          xy(root[0] + half * 0.7 + d[0] * 0.3, y1 + d[1] * 0.55) +
          ' ' +
          xy(...tip) +
          'Q' +
          xy(root[0] - half * 0.6 + d[0] * 0.12, y1 + d[1] * 0.5) +
          ' ' +
          xy(root[0] - half, y1)
        : '';
      // A tail on the side starts well inside the bubble, so the rounded corner never shows a notch beside it.
      const way = side === 'right' ? 1 : -1,
        from = root[0] - way * r * 0.9,
        arm = (k, at) => xy(root[0] + d[0] * at, root[1] + k * half + d[1] * at);
      if (!low)
        art =
          '<path fill="' +
          fill +
          '" d="M' +
          xy(from, root[1] - half * 1.1) +
          'Q' +
          arm(-0.9, 0.35) +
          ' ' +
          xy(...tip) +
          'Q' +
          arm(0.75, 0.3) +
          ' ' +
          xy(from, root[1] + half * 1.1) +
          'Z"/>';
      art +=
        '<path fill="' +
        fill +
        '" d="M' +
        xy(x0 + r, y0) +
        'H' +
        n1(x1 - r) +
        'C' +
        xy(x1 - c, y0) +
        ' ' +
        xy(x1, y0 + c) +
        ' ' +
        xy(x1, y0 + r) +
        'V' +
        n1(y1 - r) +
        'C' +
        xy(x1, y1 - c) +
        ' ' +
        xy(x1 - c, y1) +
        ' ' +
        xy(x1 - r, y1) +
        tail +
        'H' +
        n1(x0 + r) +
        'C' +
        xy(x0 + c, y1) +
        ' ' +
        xy(x0, y1 - c) +
        ' ' +
        xy(x0, y1 - r) +
        'V' +
        n1(y0 + r) +
        'C' +
        xy(x0, y0 + c) +
        ' ' +
        xy(x0 + c, y0) +
        ' ' +
        xy(x0 + r, y0) +
        'Z"/>';
    }
    return art + rowsOf(q, x, y, ink, face);
  }

  // ── what the inputs ask for ────────────────────────────────────────────────
  const HATS = ['cap', 'party-hat', 'beanie', 'graduate'],
    // Hands that are up beside the head stay in a picture that shows little else.
    UP = [
      'wave',
      'high',
      'cheer',
      'five',
      'point-up',
      'cape',
      'chin',
      'cheek',
      'brow',
      'ear',
      'mouth',
      'selfie',
      'lift',
      'horn',
    ];
  function stateOf(v) {
    const drawn = Rig.POSE[v.pose] || Rig.POSE.idle,
      // A leap reads best from the side. In 3D the figure is turned a little more, so the back foot shows.
      P = v.medium === 'clay' && v.pose === 'leaping' ? { ...drawn, yaw: drawn.yaw + 16 } : drawn,
      pose = Rig.POSE[v.pose] ? v.pose : 'idle',
      flat = v.medium !== 'clay',
      // Left to itself, the face goes with what the figure does.
      acts = flat && { sleep: 'asleep', laugh: 'laughing' }[v.motion],
      face = MOOD[given(v.expression)] ? v.expression : acts || P.face,
      mood = MOOD[face],
      side = v.flip ? -1 : 1,
      asked = LOOK[given(v.look)],
      base = asked || LOOK[P.look || mood.look || 'ahead'] || [0, 0],
      nudge = [(num(v.eyeX, 0) / 100) * side, num(v.eyeY, 0) / 100],
      prop = given(v.prop) || P.prop || 'none',
      gaze = [base[0] * (asked ? side : 1) + nudge[0], base[1] + nudge[1]],
      far = Math.hypot(...gaze);
    if (far > 1.25) for (const i of [0, 1]) gaze[i] *= 1.25 / far;
    const got = Rig.grab(P, prop);
    // A thing that needs both hands leaves none to hold an edge with, so the picture shows it instead.
    // Something chosen to hold needs hands, so the figure stands up far enough to show it. What only comes with a pose is put down.
    const framing =
        v.framing === 'peek' && got.holds >= 0 && given(v.prop) ? 'portrait' : v.framing || 'full',
      peek = framing === 'peek';
    const wear = given(v.wear) || (v.wear === 'pose' ? P.wear : '') || 'none',
      loop = Math.max(1, num(v.loop, 4)),
      motion = Motion.plan(flat ? v.motion || 'still' : 'still', pose, {
        loop,
        energy: num(v.energy, 60) / 60,
        from: (num(v.moment, 0) / 100) * loop,
        wag: CAST[v.animal]?.tail?.kind === 'plume' && P.tail !== 'low',
      }),
      open = {
        smile: 'grin',
        smirk: 'grin',
        tiny: 'o',
        hmm: 'o',
        flat: 'o',
        press: 'o',
        frown: 'o',
        wobble: 'o',
        tongue: 'grin',
      };
    const st = {
      swing: flat ? 0 : 24,
      P,
      pose,
      face,
      mood,
      prop: Things.HELD[prop] || Things.BOTH[prop] ? prop : 'none',
      arms: got.arms,
      holds: got.holds,
      edge: [false, false],
      hush: peek,
      wear,
      hat: HATS.includes(wear),
      accent: given(v.accent) || (v.accent === 'pose' ? P.accent : '') || 'none',
      mouth: motion.talk ? open[mood.mouth] || mood.mouth : mood.mouth,
      gaze,
      blink: clamp01(num(v.blink, 0) / 100),
      lean: num(v.lean, 0),
      headTilt: num(v.headTilt, 0),
      headTurn: num(v.headTurn, 0) * (flat ? 0.68 : 1),
      headNod: num(v.headNod, 0) * (flat ? 0.75 : 1),
      flat,
      ...(!flat && { light: v.light === 'soft' || v.light === 'drama' ? v.light : 'studio' }),
      nearAngle: num(v.armNearAngle, 0),
      farAngle: num(v.armFarAngle, 0),
      tail: num(v.tail, 0),
      flip: !!v.flip,
      loop,
      motion,
      framing,
      shadow: v.shadow !== false && framing === 'full',
    };
    return st;
  }
  /**
   * The skeleton of a state. Behind an edge a hand either clears it or holds on to it: a hand that is up but too
   * low is lifted a little further, because a few fingertips would only look cut off.
   */
  function solve(sp, st, see) {
    const J = Rig.solve(sp, st);
    if (st.framing !== 'peek') return J;
    st.edge = st.arms.map((a, i) => {
      if (!UP.includes(a) && st.holds !== i) return true;
      const key = i ? 'farAngle' : 'nearAngle',
        from = st[key];
      for (const more of [0, 12, 24, 36, 48]) {
        const now = from + (i ? -more : more),
          K = more ? Rig.solve(sp, { ...st, [key]: now }) : J;
        const at = see(K.arms[i].wrist),
          h = holds(sp, K, st, see);
        // Clear of the edge, and not across the face.
        if (at[1] < h.ledge - 6 && Math.abs(at[0] - h.mid) > h.clear) {
          st[key] = now;
          return false;
        }
      }
      return true;
    });
    st.arms = st.arms.map((a, i) => (st.edge[i] ? 'rest' : a));
    if (st.holds === 2 || st.edge[st.holds]) {
      st.prop = 'none';
      st.holds = -1;
    }
    return Rig.solve(sp, st);
  }
  /** A short name for a state, so two drawings on one page never share the names of their clips. */
  function tagOf(x) {
    let h = 5381;
    for (let i = 0; i < x.length; i++) h = ((h * 33) ^ x.charCodeAt(i)) >>> 0;
    return '-' + h.toString(36);
  }

  // ── the figure's own measures ──────────────────────────────────────────────
  /** How tall this animal stands, ears and all. Poses that are lower are never blown up much past this. */
  function tall(sp) {
    const J = Rig.solve(sp, {
        P: Rig.POSE.idle,
        prop: 'none',
        arms: Rig.POSE.idle.a,
        holds: -1,
        lean: 0,
        headTilt: 0,
        headTurn: 0,
        headNod: 0,
        nearAngle: 0,
        farAngle: 0,
        tail: 0,
      }),
      e = sp.ears,
      up = Math.max(sp.skull[0][1] + sp.skull[0][4], e.r ? (e.y || 0) + e.r[1] : 0);
    return S * (J.head[10] + up);
  }
  const join = (a, b) =>
    b
      ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]
      : a;
  /** How far the parts of a moving figure can stray outside the still one: at the sides, and above. */
  function stray(m, energy) {
    const e = energy / 60;
    return (
      {
        bounce: [10, 54 * e],
        celebrate: [30, 34 * e],
        run: [24, 17 * e],
        wave: [24, 8],
        dance: [34 * e, 12],
        laugh: [6, 9 * e],
        welcome: [16, 14],
        punch: [30, 8],
        alive: [6, 8],
        sleep: [6, 14 * e],
      }[m] || (m === 'still' ? [0, 0] : [12, 10])
    );
  }

  // ── on the canvas ──────────────────────────────────────────────────────────
  /** How much wider than its words a bubble is, points and bumps included, in letter heights. */
  const ROUND = { thought: 2.9, shout: 2.78 };
  /** Set the figure and its words on a canvas. `fig` holds { box, head, headBox, tall, look } in drawing pixels. */
  function place(fig, q, W, H) {
    const m = 0.05 * Math.min(W, H),
      { framing, words, kind, flip } = q,
      crop = framing !== 'full',
      hb = fig.headBox,
      hw = hb[2] - hb[0],
      hh = hb[3] - hb[1];
    let b = fig.box;
    if (crop) {
      // A crop keeps what is beside the head and above the line it is cut on, such as a hand that waves.
      const peek = framing === 'peek',
        y = peek ? fig.ledge : hb[3] + hh * 0.26,
        u = fig.upper(peek ? y - 30 : fig.head[1] + hh * 0.3),
        most = hw / 2 + 150,
        grip = peek ? fig.grip + 46 : 0,
        // A thing in hand is shown whole when it is near enough to the head.
        q = !peek && fig.keep && fig.keep[3] < y + hh * 0.85 ? fig.keep : null;
      b = [
        Math.max(fig.head[0] - most, Math.min(hb[0], u[0], fig.head[0] - grip)) - 8,
        Math.min(hb[1], u[1]) - 4,
        Math.min(fig.head[0] + most, Math.max(hb[2], u[2], fig.head[0] + grip)) + 8,
        y,
      ];
      if (q) b = join(b, [q[0], q[1], q[2], q[3] + 14]);
    }
    const bw = b[2] - b[0],
      bh = b[3] - b[1],
      most = framing === 'full' ? (H - 2 * m) / (fig.tall * 0.9) : Infinity,
      foot = crop ? H : H - m,
      fitIn = (w, h) =>
        Math.min(w / bw, h / bh, most, framing === 'peek' ? (0.6 * H) / bh : Infinity);
    if (!words) {
      const k = fitIn(W - 2 * m, foot - m),
        x = W / 2 - (k * (b[0] + b[2])) / 2,
        y = crop ? H - k * b[3] : (H - k * bh) / 2 - k * b[1];
      return { k, x, y, cut: crop };
    }
    const wideOne = W / H > 1.32;
    if (!wideOne) {
      const base = Math.min(W, H * 0.9),
        t = set(words, W - 2 * m, H * 0.24, base * 0.074, ROUND[kind] || 1.9),
        px = t.size * (kind === 'thought' ? 1.15 : 0.95),
        py = t.size * (kind === 'thought' ? 0.95 : 0.62),
        w = Math.max(t.w + 2 * px, t.size * 3.4),
        h = t.h + 2 * py - t.size * 0.12,
        out = kind === 'shout' ? t.size * 0.42 : kind === 'thought' ? t.size * 0.28 : 0,
        gap = Math.max(t.size * 0.95, 0.045 * H),
        k = fitIn(W - 2 * m, foot - m - h - 2 * out - gap),
        all = h + 2 * out + gap + k * bh,
        top = crop ? Math.max(m, H - all) : (H - all) / 2,
        y = crop ? H - k * b[3] : top + h + 2 * out + gap - k * b[1],
        x = W / 2 - (k * (b[0] + b[2])) / 2,
        cy = (crop ? y + k * b[1] - gap - out - h : top + out) + h / 2,
        hx = x + k * fig.head[0],
        hy = y + k * hb[1],
        cx = Math.max(m + w / 2 + out, Math.min(W - m - w / 2 - out, W / 2 + (hx - W / 2) * 0.35)),
        // The tail reaches down towards the head, but never far past where the figure begins.
        end = Math.min(hy - gap * 0.22, y + k * b[1] + 0.07 * H);
      return {
        k,
        x,
        y,
        cut: crop,
        say: {
          t,
          kind,
          cx,
          cy,
          w,
          h,
          tip: [hx + (cx >= hx ? 1 : -1) * t.size * 0.2, Math.max(cy + h / 2 + gap * 0.6, end)],
          side: 'down',
        },
      };
    }
    // On a wide canvas the words stand beside the figure, on the side the face looks to.
    const room = W - 2 * m,
      way = (fig.look < -0.3 ? -1 : 1) * (flip ? -1 : 1),
      k = fitIn(room * 0.5, foot - m),
      fw = k * bw,
      gap = 0.05 * H + 0.012 * W,
      t = set(words, Math.min(room - fw - gap, 0.6 * W), H * 0.56, H * 0.13, ROUND[kind] || 1.9),
      px = t.size * (kind === 'thought' ? 1.15 : 0.95),
      py = t.size * (kind === 'thought' ? 0.95 : 0.62),
      w = Math.max(t.w + 2 * px, t.size * 3.4),
      h = t.h + 2 * py - t.size * 0.12,
      out = kind === 'shout' ? t.size * 0.42 : kind === 'thought' ? t.size * 0.28 : 0,
      all = fw + gap + w + 2 * out,
      left = (W - all) / 2,
      fx = way > 0 ? left : W - left - fw,
      x = fx - k * b[0],
      y = crop ? H - k * b[3] : (H - k * bh) / 2 - k * b[1],
      cx = way > 0 ? left + fw + gap + out + w / 2 : W - left - fw - gap - out - w / 2,
      hy = y + k * fig.head[1],
      cy = Math.max(m + out + h / 2, Math.min(H - m - out - h / 2, hy - h * 0.18)),
      edge = way > 0 ? cx - w / 2 : cx + w / 2;
    return {
      k,
      x,
      y,
      cut: crop,
      say: {
        t,
        kind,
        cx,
        cy,
        w,
        h,
        tip: [
          edge - way * gap * 0.92,
          Math.max(cy - h * 0.3, Math.min(cy + h * 0.42, hy + k * hh * 0.12)),
        ],
        side: way > 0 ? 'left' : 'right',
      },
    };
  }
  /**
   * The same layout with the figure larger, smaller or further over: `figure` holds a scale, and a shift in percent of
   * the picture. It grows about the middle, or about the lower edge when that edge cuts the figure. The words go along.
   */
  function moved(lay, figure, framing, W, H) {
    const f = figure || {},
      s = Math.max(0.25, Math.min(3, num(f.scale, 1) || 1)),
      side = (v) => Math.max(-100, Math.min(100, num(v, 0))),
      px = side(f.x),
      // An animal that looks over the edge of the picture may sink behind that edge, never rise off it.
      py = framing === 'peek' ? Math.max(0, side(f.y)) : side(f.y),
      ax = W / 2,
      ay = framing === 'full' ? H / 2 : H,
      tx = ax + (W * px) / 100 - s * ax,
      ty = ay + (H * py) / 100 - s * ay;
    return {
      ...lay,
      k: lay.k * s,
      x: tx + s * lay.x,
      y: ty + s * lay.y,
      go:
        s === 1 && !px && !py
          ? ''
          : 'translate(' + n1(tx) + ' ' + n1(ty) + ') scale(' + +s.toFixed(4) + ')',
      hold: [ax, ay, s, px, py],
    };
  }
  const rgb = (h) =>
      [1, 3, 5]
        .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)),
    light = (h) => {
      const [r, g, b] = rgb(h);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    },
    apart = (a, b) => {
      const x = light(a) + 0.05,
        y = light(b) + 0.05;
      return x > y ? x / y : y / x;
    };
  /** The colours a picture is set in. `on` is the colour that reads on the brand colour. */
  /** The same hue, brighter or deeper, until it stands clear of what is behind it. */
  function clearOf(tone, fill) {
    const low = light(tone) < 0.22,
      rgb = [1, 3, 5].map((i) => Number.parseInt(tone.slice(i, i + 2), 16)),
      k = low ? Math.min(3, 125 / Math.max(1, ...rgb)) : 1,
      vivid =
        '#' +
        rgb
          .map((n) =>
            Math.min(255, Math.round(n * Math.max(1, k)))
              .toString(16)
              .padStart(2, '0')
          )
          .join('');
    let q = vivid;
    for (let t = 0; t < 0.7 && apart(q, fill) < 2.5; t += 0.05)
      q = Things.mixed(vivid, low ? '#ffffff' : '#070b12', t);
    return q;
  }
  function groundOf(style, c) {
    const fill =
        {
          surface: c.surface,
          night: '#202435',
          brand: c.brand,
          tint: Things.mixed(c.surface, c.brand, 0.16),
        }[style] || '',
      hidden = fill && apart(c.brand, fill) < 1.6;
    return {
      fill,
      dark: !!fill && light(fill) < 0.16,
      say: hidden ? [c.on, apart(c.on, c.brand) > 3 ? c.brand : c.ink] : [c.brand, c.on],
    };
  }
  /** The whole drawing. `art` is in drawing pixels, `over` in canvas pixels. */
  function sheet(q) {
    const { W, H, lay, ground, title, name, under = '', art, attrs = '', tag, face } = q,
      s = lay.say,
      cut = lay.cut ? 'fauna-page' + tag : '';
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" data-pose-rig=""' +
      attrs +
      ' viewBox="0 0 ' +
      n1(W) +
      ' ' +
      n1(H) +
      '" width="100%" height="100%" role="img"><title>' +
      escapeText(title) +
      '</title>' +
      (ground.fill
        ? '<rect id="background' +
          tag +
          '" width="' +
          n1(W) +
          '" height="' +
          n1(H) +
          '" fill="' +
          ground.fill +
          '"/>'
        : '') +
      '<g data-pose-figure="">' +
      (cut
        ? '<clipPath id="' +
          cut +
          '"><path d="M0 0H' +
          n1(W) +
          'V' +
          n1(H) +
          'H0Z"/></clipPath><g clip-path="url(#' +
          cut +
          ')">'
        : '') +
      under +
      '<g' +
      (name ? ' id="' + name + tag + '"' : '') +
      ' transform="translate(' +
      n1(lay.x) +
      ' ' +
      n1(lay.y) +
      ') scale(' +
      +lay.k.toFixed(4) +
      ')">' +
      art +
      '</g>' +
      (cut ? '</g>' : '') +
      (s
        ? Draw.layer(
            s.kind === 'thought' ? 'thought-bubble' : 'speech-bubble',
            tag,
            '<g data-pose-words=""' +
              (lay.go ? ' transform="' + lay.go + '"' : '') +
              '>' +
              bubble(
                s.t,
                s.kind,
                s.cx,
                s.cy,
                s.w,
                s.h,
                s.tip,
                s.side,
                ground.say[0],
                ground.say[1],
                face
              ) +
              '</g>'
          )
        : '') +
      '</g></svg>'
    );
  }

  // ── the flat drawing ───────────────────────────────────────────────────────
  function flat(sp, st, q) {
    const { c, ground, W, H, tag } = q;
    st.tag = tag;
    st.board = st.prop === 'sign' ? onSign(q.sign, q.face, st.flip) : '';
    const J = solve(sp, st, (p) => Flat.see(p)),
      F = Draw.figure(J, st, ground.dark, c),
      m = st.motion,
      list =
        st.accent !== 'none'
          ? Marks.list(
              sp,
              st.accent,
              st.tones || c,
              (x, y) => {
                const h = Flat.see(J.head.slice(9)),
                  p = Flat.see(at(J.head, x, y, 0));
                return [(p[0] - h[0]) / S, (h[1] - p[1]) / S];
              },
              st.wear
            )
          : [];
    let box = F.box,
      shade = '';
    // The ground under the feet, or under the whole skirt of an octopus.
    const feet = J.legs?.length ? J.legs.map((l) => Flat.see(l.ankle)[0]) : [400],
      wideAt = J.legs?.length ? (J.P.sit ? 104 : 78) : sp.rp * S * 1.55,
      x0 = Math.min(...feet, Flat.see(J.back[0])[0]) - wideAt,
      x1 = Math.max(...feet, Flat.see(J.back[0])[0]) + wideAt,
      air = J.P.air ? 0.74 : 1,
      gx = (x0 + x1) / 2,
      rx = ((x1 - x0) / 2) * air,
      gy = GROUND + 7;
    if (st.shadow) {
      shade =
        '<g id="shadow' +
        tag +
        '" transform="translate(' +
        n1(gx) +
        ' ' +
        gy +
        ')" opacity="' +
        (ground.dark ? 0.34 : air < 1 ? 0.1 : 0.15) +
        '"><g>' +
        m.shadow +
        '<ellipse rx="' +
        n1(rx) +
        '" ry="' +
        n1(rx * 0.13) +
        '" fill="' +
        (ground.dark ? '#05070d' : '#202435') +
        '"/></g></g>';
      box = join(box, [gx - rx, gy - rx * 0.13, gx + rx, gy + rx * 0.13]);
    }
    // Most marks float behind the figure. A drop of sweat sits on the brow.
    const some = (front) =>
        Marks.draw(
          list.filter((o) => !!o.front === front),
          F.head,
          S,
          st.flip,
          m.float
        ),
      marks = some(false),
      markBox = list.length ? Marks.box(list, F.head, S) : null;
    box = join(box, markBox);
    if (m.mode !== 'still') {
      const [out, up] = stray(m.mode, q.energy),
        side = out + (m.cape && st.wear === 'cape' ? 0.45 * q.energy : 0);
      box = [box[0] - side, box[1] - up, box[2] + side, box[3]];
    }
    // Everything breathes, hops and sways about the point where it stands.
    const stand = (a) => 'translate(' + n1(400 * a) + ' ' + GROUND * a + ')';
    let art = F.art;
    if (m.breath)
      art =
        '<g transform="' +
        stand(1) +
        '"><g>' +
        m.breath +
        '<g transform="' +
        stand(-1) +
        '">' +
        art +
        '</g></g></g>';
    if (m.sway)
      art =
        '<g>' + Motion.run('rotate', st.loop, Motion.about([400, GROUND], m.sway)) + art + '</g>';
    if (m.lift) art = '<g>' + m.lift + art + '</g>';
    const withLift = (x) => (x ? '<g>' + (m.lift || '') + x + '</g>' : '');
    art =
      shade +
      withLift(Draw.layer('accent', tag, marks)) +
      art +
      withLift(Draw.layer('accent-front', tag, some(true)));
    const upper = (y) => {
      const u = F.upper(y),
        k = markBox && markBox[1] < y ? markBox : null;
      return k ? [Math.min(u[0], k[0]), Math.min(u[1], k[1]), Math.max(u[2], k[2])] : u;
    };
    let fig = {
      box,
      head: F.head,
      headBox: F.headBox,
      tall: tall(sp),
      look: st.gaze[0],
      upper,
      ...holds(sp, J, st, (p) => Flat.see(p)),
    };
    if (st.framing === 'peek') art += Draw.layer('paws', tag, paws(sp, st, F, ground.dark, fig));
    if (st.flip) {
      const f = (b) => [800 - b[2], b[1], 800 - b[0], b[3]];
      art = '<g transform="matrix(-1 0 0 1 800 0)">' + art + '</g>';
      fig = {
        ...fig,
        box: f(fig.box),
        headBox: f(fig.headBox),
        head: [800 - fig.head[0], fig.head[1]],
        keep: fig.keep && f(fig.keep),
        upper: (y) => {
          const u = upper(y);
          return [800 - u[2], u[1], 800 - u[0]];
        },
      };
    }
    const lay = moved(
      place(fig, { framing: st.framing, words: q.words, kind: q.kind, flip: st.flip }, W, H),
      q.figure,
      st.framing,
      W,
      H
    );
    // A drawing that moves says how long one loop is, so a film or a GIF ends where it began.
    return sheet({
      ...q,
      lay,
      art,
      attrs:
        ' data-pose-move="figure"' +
        (m.mode === 'still' ? '' : ' data-clip-ms="' + Math.round(st.loop * 1000) + '"'),
    });
  }
  /**
   * What a crop needs to know: `ledge` is the edge a peeking animal looks over, just above its mouth, `grip` how
   * far from the middle its hands hold on, and `keep` the box round whatever it holds.
   */
  function holds(sp, J, st, see) {
    const n = sp.nose,
      y =
        n.kind === 'none'
          ? (sp.eye.y - sp.eye.r + sp.mouth.y) / 2
          : sp.mouth.y + Math.max(0.16, (n.y - n.h * 0.8 - sp.mouth.y) * 0.4),
      box = (o, rx, up, low) => {
        const p = see(o);
        return [p[0] - rx * S, p[1] - up * S, p[0] + rx * S, p[1] + low * S];
      };
    return {
      ledge: see(at(J.head, 0, y, sp.c))[1],
      mid: see(J.head.slice(9))[0],
      clear: sp.a * (sp.ears.kind === 'drop' ? 1.05 : 0.86) * S,
      // Beside the head, or under the eyes when long ears hang where the hands would be.
      grip: sp.a * (sp.ears.kind === 'drop' ? 0.62 : 1.06) * S,
      keep:
        st.holds === 2
          ? box(J.both.slice(9), J.span + 0.75, 1.7, 1.75)
          : st.holds >= 0
            ? box(J.held.slice(9), 1.5, 2, 1.1)
            : null,
    };
  }
  function paws(sp, st, F, dark, { ledge: y, grip }) {
    const C = Draw.colours(sp.primary ? { ...sp, paw: sp.primary } : sp, sp.paw ? 'paw' : 'fur', dark),
      s = (sp.hand || 0.9) * S,
      w = s * 0.4;
    return [-1, 1]
      .map((d, i) => {
        if (!st.edge[i]) return '';
        const x = F.head[0] + d * grip,
          n = sp.tako ? [0] : [-1, 0, 1],
          W2 = sp.tako ? s * 0.95 : w,
          up = (j) => y - s * (sp.tako ? 0.95 : 0.62 - Math.abs(j) * 0.09),
          bar = (j, e) =>
            Things.box(
              x + j * w * 0.94 - W2 / 2 - e,
              up(j) - e,
              W2 + 2 * e,
              s * 1.6,
              W2 / 2 + e,
              e ? C.dark : C.fur
            );
        return (
          n.map((j) => bar(j, 5)).join('') +
          n.map((j) => bar(j, 0)).join('') +
          (sp.tako
            ? [0.3, 0.62].map((t) => Draw.ell(x, up(0) + s * t, 8, 7, sp.pad)).join('')
            : n
                .map((j) =>
                  Draw.ell(
                    x + j * w * 0.94 - w * 0.12,
                    up(j) + w * 0.42,
                    w * 0.16,
                    w * 0.22,
                    C.light,
                    ' opacity=".7"'
                  )
                )
                .join(''))
        );
      })
      .join('');
  }
  return {
    apart,
    clearOf,
    stateOf,
    solve,
    tagOf,
    tall,
    place,
    moved,
    sheet,
    flat,
    groundOf,
    onSign,
    holds,
    join,
    num,
    given,
    escapeText,
  };
})();

// ── a model for the graphics chip ────────────────────────────────────────────
// A finished picture follows one ray for each pixel, which is too slow for a hand that turns the figure. Here the
// same figure becomes a skin of small triangles, for a graphics chip to draw while the hand moves.
// Every solid is covered by itself, so the crisp edge between two of them is simply where their skins cross.
// It starts from wide cells. A corner is put on the very line where two shapes meet, when one is near. Knowing how the
// skin faces at every corner, it can tell where the skin runs between two of them without another look, and it cuts a
// side in two only where shape, paint or light ask for that.
const Mesh = (() => {
  const { S, clamp01, step01 } = Sculpt,
    [ELL, BEZ, LOFT, BOX, CONE, RING, EXTR, LID] = [0, 1, 2, 3, 4, 5, 6, 7],
    PART = 36, // the number a shape keeps its part in: 0 for the body, otherwise one more than the part
    FOOT = 0.002, // how soft the edge of a painted mark is, on top of its own softness
    CAP = 0.7, // nothing further than this counts for a look near the skin
    REST = 2000, // looks at the field between two rests
    MOST = 65535, // corners a figure may have
    E = 0.012;
  const SRGB = new Uint8Array(4097);
  for (let i = 0; i <= 4096; i++) {
    const c = i / 4096;
    SRGB[i] = Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
  }

  /** Whole numbers to values, in flat arrays: a Map is several times slower here. */
  function table(Kind, bits) {
    let mask = 0,
      keys = null,
      vals = null,
      used = 0,
      shift = 0;
    const size = (b) => {
      mask = 2 ** b - 1;
      shift = 32 - b;
      keys = new Int32Array(mask + 1);
      vals = new Kind(mask + 1);
    };
    size(bits);
    const slot = (key) => {
      let i = Math.imul(key, 0x9e3779b1) >>> shift;
      while (keys[i] !== 0 && keys[i] !== key) i = (i + 1) & mask;
      return i;
    };
    return {
      /** The place of a key, for has(), get() and put(). */
      slot,
      has: (i) => keys[i] !== 0,
      get: (i) => vals[i],
      put(i, key, value) {
        if (keys[i] === key) {
          vals[i] = value;
          return;
        }
        keys[i] = key;
        vals[i] = value;
        if (++used * 2 < mask) return;
        const k = keys,
          v = vals;
        size(33 - shift);
        for (let j = 0; j < k.length; j++)
          if (k[j]) {
            const q = slot(k[j]);
            keys[q] = k[j];
            vals[q] = v[j];
          }
      },
    };
  }
  const room = (a, n) => {
    if (a.length >= n) return a;
    const b = new a.constructor(Math.max(n, a.length * 2));
    b.set(a);
    return b;
  };

  /** The widest cell that cannot lose any part of a shape. A tube is measured by its radius, which may change along the way. */
  function pitch(a, r) {
    const t = a[0];
    if (t === ELL) return 0.9 * Math.min(a[13], a[14], a[15]);
    if (t === BEZ) return 0.9 * r;
    if (t === LOFT) return 0.12;
    if (t === BOX) return 1.2 * (Math.min(a[13], a[14], a[15]) + a[16]);
    if (t === CONE)
      return 1.2 * (a[17] ? a[17] + a[16] : Math.min(a[13], Math.max(a[14], a[15])) + a[16]);
    if (t === RING) return 0.9 * a[14];
    if (t === EXTR) return Math.min(a[25] ? 0.06 : 0.12, 1.2 * (a[14] + a[15]));
    if (t === LID) return 0.06;
    return 1;
  }

  function* build({ g, m, mats, cam, parts }, o, again) {
    const { map, dist, field } = Sculpt,
      list = m.list,
      count = list.length,
      L = Studio.LIGHTS[o.light] || Studio.LIGHTS.studio,
      rough = o.fine === false,
      WIDE = rough ? 0.36 : 0.24, // the widest cell a skin is cut into
      LEVELS = 3, // and how often one may be halved
      LEAST = WIDE / 2 ** LEVELS,
      LOOSE = rough ? 1.55 : 1, // how much wider than careful a cell may be
      EASE = Math.max(1, Math.min(2, count / 260)) * again, // wool of hundreds of tufts would ask for more corners than a chip likes to be given
      CRISP = rough ? 0.09 : 0.035; // a line between shapes that is softer than this is rounded off by a row of corners on both sides
    let OFF = 0.005, // how far a side may run off the skin
      SHORT = 0.02, // a side this short is never cut
      SNAP = 0.012, // a line this close to a corner goes through the corner
      ROUNDS = 8; // how often a triangle may be cut again
    let work = 0,
      hair = false; // looks since the last rest; whether the solid in hand is hair, which keeps no light away
    const back = () => {
      work = 0;
      Sculpt.use(g, m);
      Sculpt.alone(-1);
      Sculpt.cast(!hair);
    };
    back();

    // ── the shapes, laid out flat ──
    const type = new Uint8Array(count),
      kind = new Int32Array(count),
      stuff = new Int32Array(count),
      sign = new Float64Array(count),
      ball = new Float64Array(count * 4),
      felt = new Float64Array(count),
      need = new Float64Array(count),
      most = new Float64Array(count),
      solids = [];
    for (let i = 0; i < count; i++) {
      const a = list[i],
        b = g.B[i];
      type[i] = a[0];
      kind[i] = a[29] ? -a[29] : i;
      stuff[i] = a[27];
      sign[i] = a[25] ? -1 : 1;
      felt[i] = Math.max(a[34], a[29] ? 0.25 : 0, a[24]);
      need[i] = Math.max(LEAST, Math.min(WIDE, LOOSE * pitch(a, Math.min(a[19], a[20], a[21]))));
      most[i] = Math.max(LEAST, Math.min(WIDE, LOOSE * pitch(a, Math.max(a[19], a[20], a[21]))));
      for (let j = 0; j < 4; j++) ball[i * 4 + j] = b ? b[j] : j < 3 ? 0 : 1e6;
      let s = solids[solids.length - 1];
      if (!s || s.id !== a[26])
        solids.push(
          (s = {
            id: a[26],
            first: i,
            n: 0,
            lo: [1e9, 1e9, 1e9],
            hi: [-1e9, -1e9, -1e9],
            fine: WIDE,
            tube: a[0] === BEZ && a[29] && !a[25],
            hair: !!a[35],
            loose: !!a[PART],
          })
        );
      s.n++;
      s.fine = Math.min(s.fine, need[i]);
      if (s.n > 1) s.fine = Math.min(s.fine, WIDE / 2);
      if (a[29] !== list[s.first][29]) s.tube = false;
      if (!a[25] && b)
        for (let j = 0; j < 3; j++) {
          s.lo[j] = Math.min(s.lo[j], b[j] - b[3] - 0.13);
          s.hi[j] = Math.max(s.hi[j], b[j] + b[3] + 0.13);
        }
    }
    /** How far along a bent tube a spot is, roughly. */
    const share = (a, x, y, z) => {
      const l = a[16] * a[16] + a[17] * a[17] + a[18] * a[18];
      return l > 0
        ? clamp01(((x - a[1]) * a[16] + (y - a[2]) * a[17] + (z - a[3]) * a[18]) / l)
        : 0;
    };
    const cellAt = (h, x, y, z) => {
      if (need[h] === most[h]) return need[h];
      const a = list[h],
        t = share(a, x, y, z);
      return Math.max(
        LEAST,
        LOOSE * pitch(a, a[19] + (2 * (a[20] - a[19]) + (a[21] - 2 * a[20] + a[19]) * t) * t)
      );
    };
    const softAt = (h, x, y, z) => {
      const a = list[h];
      return type[h] === BEZ ? a[24] + (a[22] - a[24]) * share(a, x, y, z) : a[24];
    };
    const glossy = mats.map((M) => M.spec > 0.5 && M.soft < 0.4),
      sameStuff = (p, q) => {
        const a = mats[p],
          b = mats[q];
        return (
          a.spec === b.spec &&
          a.soft === b.soft &&
          (a.skin || 0) === (b.skin || 0) &&
          (a.fill || 0) === (b.fill || 0)
        );
      };
    const alike = (p, q) =>
      sameStuff(p, q) &&
      mats[p].c[0] === mats[q].c[0] &&
      mats[p].c[1] === mats[q].c[1] &&
      mats[p].c[2] === mats[q].c[2];

    // ── corners and triangles, all solids together ──
    let P = new Float32Array(90000),
      N = new Float32Array(90000),
      C = new Float32Array(90000),
      O = new Float32Array(30000),
      H = new Int32Array(30000),
      F = new Uint8Array(30000),
      J = new Int32Array(30000),
      A = new Int32Array(30000),
      B = new Int32Array(30000),
      T = new Int32Array(180000),
      nv = 0,
      nt = 0;
    let near = new Int32Array(32768),
      na = 0,
      lf = 0,
      lt = 0; // lists of the shapes that matter somewhere, and the one in use
    const vertex = (x, y, z) => {
      if (nv + 1 > O.length) {
        P = room(P, nv * 3 + 3);
        N = room(N, nv * 3 + 3);
        C = room(C, nv * 3 + 3);
        O = room(O, nv + 1);
        H = room(H, nv + 1);
        F = room(F, nv + 1);
        J = room(J, nv + 1);
        A = room(A, nv + 1);
        B = room(B, nv + 1);
      }
      P[nv * 3] = x;
      P[nv * 3 + 1] = y;
      P[nv * 3 + 2] = z;
      O[nv] = -1;
      F[nv] = 0;
      J[nv] = -1;
      A[nv] = lf;
      B[nv] = lt;
      return nv++;
    };
    // What is known of a corner: it lies inside another solid; no other shape is blended in where it is.
    const DEEP = 1,
      PURE = 2;
    const use = (v) => {
      lf = A[v];
      lt = B[v];
    };

    // ── what the skin is like at a spot ──
    let sx = 0,
      sy = 0,
      sz = 0,
      mx = 0,
      my = 0,
      mz = 0,
      sk = -1,
      pure = false,
      solid = null;
    /** The skin nearest to a spot: where that is, the way it faces, its shape and whether that shape is alone there. */
    function skin(x, y, z, reach) {
      const one = lt - lf === 1;
      for (let turn = 0; ; turn++) {
        let d, k, a, b, c, e;
        if (one) {
          k = near[lf];
          d = dist(k, x, y, z);
          pure = true;
          work += 0.1;
        } else {
          d = field(near, lf, lt, x, y, z, CAP);
          k = Sculpt.hit;
          work += 0.4;
          pure = k >= 0 && Math.abs(sign[k] * dist(k, x, y, z) - d) < 1e-9;
        }
        if (pure) {
          const s = sign[k];
          a = s * dist(k, x + E, y - E, z - E);
          b = s * dist(k, x - E, y - E, z + E);
          c = s * dist(k, x - E, y + E, z - E);
          e = s * dist(k, x + E, y + E, z + E);
          work += 0.4;
        } else {
          a = field(near, lf, lt, x + E, y - E, z - E, CAP);
          b = field(near, lf, lt, x - E, y - E, z + E, CAP);
          c = field(near, lf, lt, x - E, y + E, z - E, CAP);
          e = field(near, lf, lt, x + E, y + E, z + E, CAP);
          work += 1.4;
        }
        mx = a - b - c + e;
        my = -a - b + c + e;
        mz = -a + b - c + e;
        const l = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
        mx /= l;
        my /= l;
        mz /= l;
        const q = Math.max(-reach, Math.min(reach, (d * 4 * E) / l));
        x -= mx * q;
        y -= my * q;
        z -= mz * q;
        sk = k;
        if (turn === 3 || (q < 0.015 && q > -0.015)) break;
      }
      sx = x;
      sy = y;
      sz = z;
    }
    const seat = (v) => {
      const i = v * 3;
      P[i] = sx;
      P[i + 1] = sy;
      P[i + 2] = sz;
      N[i] = mx;
      N[i + 1] = my;
      N[i + 2] = mz;
      F[v] = pure ? PURE : 0;
    };
    // Light that is kept out by things further off changes slowly, so it is read from a wide lattice, filled as it is asked for.
    const WL = 0.5,
      w0 = g.lo.map((v) => v - 1.6),
      [wx, wy, wz] = [0, 1, 2].map((j) => Math.ceil((g.hi[j] - g.lo[j] + 3.2) / WL) + 2),
      wideAt = new Float32Array(wx * wy * wz).fill(NaN);
    const node = (i, j, k) => {
      const c = (k * wy + j) * wx + i;
      let d = wideAt[c];
      if (d !== d) {
        d = wideAt[c] = g.wide(w0[0] + i * WL, w0[1] + j * WL, w0[2] + k * WL);
        work += 3;
      }
      return d;
    };
    function wide(x, y, z) {
      x = (x - w0[0]) / WL;
      y = (y - w0[1]) / WL;
      z = (z - w0[2]) / WL;
      const i = Math.max(0, Math.min(wx - 2, x | 0)),
        j = Math.max(0, Math.min(wy - 2, y | 0)),
        k = Math.max(0, Math.min(wz - 2, z | 0)),
        a = x - i,
        b = y - j,
        c = z - k;
      const f = (n) =>
        (node(i, j, n) * (1 - a) + node(i + 1, j, n) * a) * (1 - b) +
        (node(i, j + 1, n) * (1 - a) + node(i + 1, j + 1, n) * a) * b;
      return f(k) * (1 - c) + f(k + 1) * c;
    }
    /** Room light that reaches a corner (hair keeps none away), and whether it lies inside another solid. */
    function open(v) {
      const i = v * 3,
        nx = N[i],
        ny = N[i + 1],
        nz = N[i + 2],
        x = P[i],
        y = P[i + 1],
        z = P[i + 2];
      let q = 0;
      if (hair) Sculpt.cast(true);
      // The furthest look comes first: when it finds next to nothing near, the closer ones cannot find more.
      const far = 0.37 - map(x + nx * 0.4, y + ny * 0.4, z + nz * 0.4);
      work++;
      if (far > 0.02) {
        q = far * 0.551368;
        for (let h = 0.27, w = 0.6724; h > 0; h -= 0.1, w /= 0.82) {
          const d = h - map(x + nx * (h + 0.03), y + ny * (h + 0.03), z + nz * (h + 0.03));
          work++;
          if (d <= 0) break;
          q += d * w;
        }
        if (solids.length > 1 && !solid.loose) {
          if (map(x, y, z) < -0.02) F[v] |= DEEP;
          work++;
        }
      } else if (far > 0) q = far * 1.118;
      const a = 0.95 - wide(x + nx * 0.98, y + ny * 0.98, z + nz * 0.98),
        b = 1.45 - wide(x + nx * 1.48, y + ny * 1.48, z + nz * 1.48);
      if (hair) Sculpt.cast(false);
      O[v] = Math.exp(-(q * 2.1 + ((a > 0 ? a * 0.42 : 0) + (b > 0 ? b * 0.24 : 0)) * 0.75));
    }
    const mt = {
      r: 0,
      g: 0,
      b: 0,
      gloss: 0,
      spec: 0,
      soft: 0,
      clear: 0,
      lit: 1,
      skin: 0,
      fill: 0,
      bump: 0,
    };
    /** The colour at a spot on shape `k`, before any light, left in `mt`. */
    function tone(k, x, y, z, nx, ny, nz) {
      const M = mats[stuff[k]];
      mt.r = M.c[0];
      mt.g = M.c[1];
      mt.b = M.c[2];
      if (M.paint) {
        M.paint(x, y, z, nx, ny, nz, mt, FOOT);
        work += 0.4;
      }
    }
    function dye(v, k) {
      const i = v * 3;
      H[v] = k;
      tone(k, P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2]);
      C[i] = mt.r;
      C[i + 1] = mt.g;
      C[i + 2] = mt.b;
    }

    // ── where shapes meet ──
    // A corner on such a line belongs to two shapes, or to three, and may look different from each side. This keeps
    // the shapes, the way each side faces and, once somebody asks, a corner for each side.
    let RS = new Int32Array(3000),
      RN = new Float32Array(9000),
      RT = new Int32Array(3000),
      RC = new Uint8Array(1000),
      RW = new Float32Array(1000),
      nr = 0;
    const G = new Float64Array(9),
      D3 = new Float64Array(3);
    let bend = 1,
      bx = 0,
      by = 0,
      bz = 0,
      room3 = 0; // how the sides face at the last meeting, and how alike; the cell a corner has to stay in
    function facing(i, k, x, y, z) {
      const s = sign[k],
        a = s * dist(k, x + E, y - E, z - E),
        b = s * dist(k, x - E, y - E, z + E),
        c = s * dist(k, x - E, y + E, z - E),
        d = s * dist(k, x + E, y + E, z + E),
        nx = a - b - c + d,
        ny = -a - b + c + d,
        nz = -a + b - c + d,
        l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      G[i * 3] = nx / l;
      G[i * 3 + 1] = ny / l;
      G[i * 3 + 2] = nz / l;
      D3[i] = (a + b + c + d) / 4;
      work += 0.4;
    }
    /** Moves a spot to the line where shapes p and q meet, or to the corner where they meet r. False when that is not close by. */
    function meet(x, y, z, p, q, r, reach) {
      const X = x,
        Y = y,
        Z = z,
        last = Math.max(p, q, r),
        aim = sign[last] * softAt(last, x, y, z) * 0.25;
      for (let turn = 0; ; turn++) {
        facing(0, p, x, y, z);
        facing(1, q, x, y, z);
        const t = G[0] * G[3] + G[1] * G[4] + G[2] * G[5],
          r1 = aim - D3[0],
          r2 = aim - D3[1];
        let dx, dy, dz;
        if (r < 0) {
          const det = 1 - t * t;
          if (det < 0.02) return false;
          const u = (r1 - t * r2) / det,
            w = (r2 - t * r1) / det;
          dx = G[0] * u + G[3] * w;
          dy = G[1] * u + G[4] * w;
          dz = G[2] * u + G[5] * w;
          bend = t;
        } else {
          facing(2, r, x, y, z);
          const r3 = aim - D3[2],
            ax = G[4] * G[8] - G[5] * G[7],
            ay = G[5] * G[6] - G[3] * G[8],
            az = G[3] * G[7] - G[4] * G[6],
            det = G[0] * ax + G[1] * ay + G[2] * az;
          if (det < 0.08 && det > -0.08) return false;
          dx =
            (r1 * ax + r2 * (G[7] * G[2] - G[8] * G[1]) + r3 * (G[1] * G[5] - G[2] * G[4])) / det;
          dy =
            (r1 * ay + r2 * (G[8] * G[0] - G[6] * G[2]) + r3 * (G[2] * G[3] - G[0] * G[5])) / det;
          dz =
            (r1 * az + r2 * (G[6] * G[1] - G[7] * G[0]) + r3 * (G[0] * G[4] - G[1] * G[3])) / det;
          bend = Math.min(
            t,
            G[0] * G[6] + G[1] * G[7] + G[2] * G[8],
            G[3] * G[6] + G[4] * G[7] + G[5] * G[8]
          );
        }
        const step = dx * dx + dy * dy + dz * dz;
        if (step > reach * reach) return false;
        x += dx;
        y += dy;
        z += dz;
        if (turn === 2 || step < 1e-4) break;
      }
      if ((x - X) * (x - X) + (y - Y) * (y - Y) + (z - Z) * (z - Z) > reach * reach) return false;
      // Out of its own cell, a corner would run into those of the next.
      if (
        room3 > 0 &&
        (Math.abs(x - bx) > room3 || Math.abs(y - by) > room3 || Math.abs(z - bz) > room3)
      )
        return false;
      sx = x;
      sy = y;
      sz = z;
      return true;
    }
    /** Whether two shapes look different at a spot. */
    function differ(p, q, x, y, z, nx, ny, nz) {
      const a = stuff[p],
        b = stuff[q];
      if (a === b || (alike(a, b) && !mats[a].paint && !mats[b].paint)) return false;
      if (!sameStuff(a, b)) return true;
      tone(p, x, y, z, nx, ny, nz);
      const r = Math.sqrt(mt.r),
        gg = Math.sqrt(mt.g),
        bb = Math.sqrt(mt.b);
      tone(q, x, y, z, nx, ny, nz);
      return (
        Math.abs(Math.sqrt(mt.r) - r) +
          Math.abs(Math.sqrt(mt.g) - gg) +
          Math.abs(Math.sqrt(mt.b) - bb) >
        0.03
      );
    }
    /** Writes down which shapes meet at a corner: p, q and perhaps r. Each side gets its own corner when the fold is crisp or when the two look different. */
    function record(v, p, q, r, size, met) {
      const i = v * 3,
        last = Math.max(p, q, r),
        k = softAt(last, P[i], P[i + 1], P[i + 2]),
        crisp = met && bend < 0.94 && k < CRISP;
      const see = (a, b) => differ(a, b, P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2]);
      if (nr + 1 > RC.length) {
        RS = room(RS, nr * 3 + 3);
        RN = room(RN, nr * 9 + 9);
        RT = room(RT, nr * 3 + 3);
        RC = room(RC, nr + 1);
        RW = room(RW, nr + 1);
      }
      RW[nr] = met && !crisp && bend < 0.97 ? k / Math.sqrt(2 - 2 * bend) : 0;
      const s = [
        [p, 0],
        [q, 1],
      ];
      if (r >= 0) s.push([r, 2]);
      s.sort((a, b) => a[0] - b[0]);
      for (let j = 0; j < 3; j++) {
        const e = s[j];
        RS[nr * 3 + j] = e ? e[0] : -1;
        RT[nr * 3 + j] = -1;
        for (let c = 0; c < 3; c++)
          RN[(nr * 3 + j) * 3 + c] = crisp && e ? G[e[1] * 3 + c] : N[i + c];
      }
      RC[nr] = crisp ? 2 : see(p, q) || (r >= 0 && (see(p, r) || see(q, r))) ? 1 : 0;
      J[v] = nr++;
    }
    /** Which of the shapes of a record is the skin at a spot. */
    function side(j, x, y, z) {
      let best = 0,
        d = 0;
      for (let i = 0; i < 3; i++) {
        const k = RS[j * 3 + i];
        if (k < 0) break;
        const e = sign[k] * dist(k, x, y, z);
        work += 0.1;
        if (i === 0 || (sign[k] < 0 ? e > d : e < d)) {
          d = e;
          best = i;
        }
      }
      return best;
    }
    /** The corner a triangle round x y z has to use for `v`, when its skin is of shape `h`. */
    function sided(v, h, x, y, z) {
      const j = J[v];
      if (j < 0 || RC[j] === 0) return v;
      let e = -1;
      if (h >= 0) {
        for (let i = 0; i < 3 && e < 0; i++)
          if (RS[j * 3 + i] >= 0 && kind[RS[j * 3 + i]] === kind[h]) e = i;
        for (let i = 0; i < 3 && e < 0; i++)
          if (RS[j * 3 + i] >= 0 && stuff[RS[j * 3 + i]] === stuff[h]) e = i;
      }
      const s = j * 3 + (e < 0 ? side(j, x, y, z) : e);
      if (RT[s] >= 0) return RT[s];
      use(v);
      const i = v * 3,
        w = vertex(P[i], P[i + 1], P[i + 2]);
      for (let c = 0; c < 3; c++) N[w * 3 + c] = RN[s * 3 + c];
      if (RC[j] === 2) open(w);
      else O[w] = O[v];
      F[w] = F[v];
      dye(w, RS[s]);
      return (RT[s] = w);
    }
    const store = (a, b, c) => {
      if (nt * 3 + 3 > T.length) T = room(T, nt * 3 + 3);
      T[nt * 3] = a;
      T[nt * 3 + 1] = b;
      T[nt * 3 + 2] = c;
      nt++;
    };
    /** Whether a triangle with hidden corners is hidden as a whole: its sides and its middle may still come out. */
    function buried(a, b, c) {
      const i = a * 3,
        j = b * 3,
        k = c * 3,
        under = (x, y, z) => {
          work++;
          return map(x, y, z) < -0.012;
        };
      const side = (i, j) => {
        const x = P[j] - P[i],
          y = P[j + 1] - P[i + 1],
          z = P[j + 2] - P[i + 2],
          n = x * x + y * y + z * z > 0.02 ? 4 : 2;
        for (let e = 1; e < n; e++)
          if (!under(P[i] + (x * e) / n, P[i + 1] + (y * e) / n, P[i + 2] + (z * e) / n))
            return false;
        return true;
      };
      return (
        under(
          (P[i] + P[j] + P[k]) / 3,
          (P[i + 1] + P[j + 1] + P[k + 1]) / 3,
          (P[i + 2] + P[j + 2] + P[k + 2]) / 3
        ) &&
        side(i, j) &&
        side(j, k) &&
        side(k, i)
      );
    }
    function triangle(a, b, c) {
      if (F[a] & F[b] & F[c] & DEEP && buried(a, b, c)) return;
      if (J[a] < 0 && J[b] < 0 && J[c] < 0) {
        store(a, b, c);
        return;
      }
      const x = (P[a * 3] + P[b * 3] + P[c * 3]) / 3,
        y = (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3,
        z = (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3;
      // Whose skin it is decides which side of a line it lies on: a corner that is on no line knows, otherwise the middle is looked at.
      let h = -1,
        mixed = false,
        j = -1;
      for (const v of [a, b, c]) {
        if (J[v] >= 0 && RC[J[v]]) j = v;
        else if (h < 0) h = H[v];
        else if (stuff[h] !== stuff[H[v]]) mixed = true;
      }
      if (j < 0) {
        store(a, b, c);
        return;
      }
      if (h < 0 || mixed) {
        use(j);
        field(near, lf, lt, x, y, z, CAP);
        work += 0.4;
        h = Sculpt.hit;
      }
      store(sided(a, h, x, y, z), sided(b, h, x, y, z), sided(c, h, x, y, z));
    }
    /** Puts a new corner on the skin, and on the line where shapes p and q meet when there is one in reach. */
    function settle(v, p, q, r, size) {
      const i = v * 3,
        x = P[i],
        y = P[i + 1],
        z = P[i + 2];
      use(v);
      if (
        q >= 0 &&
        (softAt(Math.max(p, q, r), x, y, z) < size * 1.3 ||
          (stuff[p] !== stuff[q] && !alike(stuff[p], stuff[q])))
      ) {
        let met = r >= 0 && meet(x, y, z, p, q, r, size * 0.8),
          three = met;
        if (!met) met = meet(x, y, z, p, q, -1, size * 0.7);
        if (met) {
          const X = sx,
            Y = sy,
            Z = sz,
            most = 0.01 + softAt(Math.max(p, q, three ? r : -1), x, y, z) * 0.2;
          skin(sx, sy, sz, 0.1);
          // Further off than that, some other shape covers the place.
          if (
            sk >= 0 &&
            Math.abs(sx - X) + Math.abs(sy - Y) + Math.abs(sz - Z) < most * 1.7 &&
            (kind[sk] === kind[p] || kind[sk] === kind[q] || (three && kind[sk] === kind[r]))
          ) {
            seat(v);
            open(v);
            dye(v, sk);
            record(v, p, q, three ? r : -1, size, true);
            return;
          }
        }
      }
      skin(x, y, z, 0.15);
      seat(v);
      open(v);
      dye(v, sk < 0 ? solid.first : sk);
    }

    // ── cutting sides in two ──
    let head = new Int32Array(4096).fill(-1),
      eTo = new Int32Array(120000),
      eNext = new Int32Array(120000),
      eCut = new Int32Array(120000),
      ne = 0,
      base = 0;
    /** What was decided about a side. Both its triangles have to hear the same answer. */
    function note(a, b, v) {
      if (a > b) {
        const c = a;
        a = b;
        b = c;
      }
      if (ne === eTo.length) {
        eTo = room(eTo, ne + 1);
        eNext = room(eNext, ne + 1);
        eCut = room(eCut, ne + 1);
      }
      while (nv - base > head.length) {
        const n = head.length;
        head = room(head, n * 2);
        head.fill(-1, n);
      }
      eTo[ne] = b;
      eCut[ne] = v;
      eNext[ne] = head[a - base];
      head[a - base] = ne++;
      return v;
    }
    /** The spot between two corners where the skin runs, and the way it faces there. */
    let qx = 0,
      qy = 0,
      qz = 0,
      ex = 0,
      ey = 0,
      ez = 0,
      ea = 0,
      eb = 0,
      el = 0,
      ia = 0,
      ib = 0;
    const n0 = new Float64Array(3),
      n1 = new Float64Array(3);
    function along(t) {
      const u = 1 - t,
        p = -t * u * u * ea,
        q = t * t * u * eb,
        w = (-4 * t * u * (ea + eb)) / (el * el);
      qx = P[ia] + t * ex + p * n0[0] + q * n1[0];
      qy = P[ia + 1] + t * ey + p * n0[1] + q * n1[1];
      qz = P[ia + 2] + t * ez + p * n0[2] + q * n1[2];
      mx = n0[0] * u + n1[0] * t + w * ex;
      my = n0[1] * u + n1[1] * t + w * ey;
      mz = n0[2] * u + n1[2] * t + w * ez;
      const l = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
      mx /= l;
      my /= l;
      mz /= l;
    }
    /** A new corner at `t` between two others. `sharp` looks at the skin itself. */
    function born(a, b, t, k, sharp) {
      along(t);
      use(t < 0.5 ? a : b);
      let v;
      if (!sharp) {
        const d = field(near, lf, lt, qx, qy, qz, CAP);
        work += 0.4;
        if (d > 0.004 || d < -0.004) sharp = true;
        else {
          v = vertex(qx - mx * d, qy - my * d, qz - mz * d);
          const i = v * 3,
            h = Sculpt.hit;
          N[i] = mx;
          N[i + 1] = my;
          N[i + 2] = mz;
          F[v] = F[a] & F[b] & PURE;
          O[v] = O[a] + (O[b] - O[a]) * t;
          if ((F[a] | F[b]) & DEEP) {
            if (map(P[i], P[i + 1], P[i + 2]) < -0.02) F[v] |= DEEP;
            work++;
          }
          dye(v, h >= 0 && stuff[h] === stuff[k] ? h : k);
          return v;
        }
      }
      skin(qx, qy, qz, 0.1);
      v = vertex(0, 0, 0);
      seat(v);
      open(v);
      dye(v, sk < 0 ? k : sk);
      return v;
    }
    const shades = new Float64Array(15);
    const put = (n, r, gg, b) => {
      shades[n * 3] = Math.sqrt(r);
      shades[n * 3 + 1] = Math.sqrt(gg);
      shades[n * 3 + 2] = Math.sqrt(b);
    };
    const apart = (i, j) =>
      Math.max(
        Math.abs(shades[i * 3] - shades[j * 3]),
        Math.abs(shades[i * 3 + 1] - shades[j * 3 + 1]),
        Math.abs(shades[i * 3 + 2] - shades[j * 3 + 2])
      );
    /** Two shapes along one side: puts a corner on the line between them. -2 when there is no such line, -1 when one of the ends will do. */
    function border(a, b, ka, kb, seen) {
      // A line that shows is looked for on the skin itself: where two shapes part slowly, a little off the skin is far off the line.
      const on = (t) => {
        along(t);
        use(t < 0.5 ? a : b);
        const d = field(near, lf, lt, qx, qy, qz, CAP);
        work += 0.4;
        qx -= mx * d;
        qy -= my * d;
        qz -= mz * d;
      };
      const gap = (t) => {
        if (seen) on(t);
        else along(t);
        work += 0.2;
        return sign[ka] * dist(ka, qx, qy, qz) - sign[kb] * dist(kb, qx, qy, qz);
      };
      let t = 0.5,
        la = ka,
        lb = kb,
        lo = 0,
        hi = 1,
        f0 = gap(0),
        f1 = gap(1),
        sure = false;
      if (f0 * f1 < 0) {
        for (let n = 0; n < 4; n++) {
          t = lo + ((hi - lo) * f0) / (f0 - f1);
          const f = gap(t);
          if (f < 0.0003 && f > -0.0003) break;
          if (f * f0 > 0) {
            lo = t;
            f0 = f;
          } else {
            hi = t;
            f1 = f;
          }
        }
        sure = true;
      } else if (!seen) return -2;
      if (seen) {
        const mine = (t) => {
            on(t);
            field(near, lf, lt, qx, qy, qz, CAP);
            work += 0.4;
            return Sculpt.hit;
          },
          w = 0.006 / el;
        if (
          !sure ||
          stuff[mine(Math.max(0, t - w))] !== stuff[ka] ||
          stuff[mine(Math.min(1, t + w))] !== stuff[kb]
        ) {
          lo = 0;
          hi = 1;
          for (let n = 0; n < 7; n++) {
            t = (lo + hi) / 2;
            const h = mine(t);
            if (h >= 0 && stuff[h] === stuff[ka]) {
              lo = t;
              la = h;
            } else {
              hi = t;
              if (h >= 0) lb = h;
            }
          }
        }
      }
      const end = t * el < SNAP ? a : (1 - t) * el < SNAP ? b : -1;
      if (end >= 0) {
        if (J[end] >= 0) return -2;
        const i = end * 3;
        facing(0, la, P[i], P[i + 1], P[i + 2]);
        facing(1, lb, P[i], P[i + 1], P[i + 2]);
        bend = G[0] * G[3] + G[1] * G[4] + G[2] * G[5];
        record(end, la, lb, -1, el, true);
        return -1;
      }
      along(t);
      use(t < 0.5 ? a : b);
      const x = qx,
        y = qy,
        z = qz,
        met = meet(x, y, z, la, lb, -1, el * 0.4);
      if (met) skin(sx, sy, sz, 0.08);
      else skin(x, y, z, 0.1);
      const v = vertex(0, 0, 0);
      seat(v);
      open(v);
      dye(v, sk < 0 ? la : sk);
      record(v, la, lb, -1, el, met);
      return v;
    }
    const plainly = (v) => {
      const c = mats[stuff[H[v]]].c,
        i = v * 3;
      return Math.abs(C[i] - c[0]) + Math.abs(C[i + 1] - c[1]) + Math.abs(C[i + 2] - c[2]) < 0.004;
    };
    const lend = (n, s) => {
      n[0] = RN[s * 3];
      n[1] = RN[s * 3 + 1];
      n[2] = RN[s * 3 + 2];
    };
    /** Where a side has to be cut: a new corner, or -1. */
    function cut(a, b, again) {
      if (F[a] & F[b] & DEEP) return -1;
      ia = a * 3;
      ib = b * 3;
      ex = P[ib] - P[ia];
      ey = P[ib + 1] - P[ia + 1];
      ez = P[ib + 2] - P[ia + 2];
      const l2 = ex * ex + ey * ey + ez * ez;
      if (l2 < SHORT * SHORT) return -1;
      const l = Math.sqrt(l2),
        ja = J[a],
        jb = J[b];
      let ka = H[a],
        kb = H[b],
        line = false;
      el = l;
      n0[0] = N[ia];
      n0[1] = N[ia + 1];
      n0[2] = N[ia + 2];
      n1[0] = N[ib];
      n1[1] = N[ib + 1];
      n1[2] = N[ib + 2];
      if (ja >= 0 || jb >= 0) {
        // A corner that belongs to more than one shape counts as part of the shape this side runs over.
        let many = 0,
          u = -1,
          w = -1;
        for (let i = 0; i < 3; i++) {
          const p = ja >= 0 ? RS[ja * 3 + i] : i ? -1 : ka;
          if (p < 0) break;
          for (let j = 0; j < 3; j++) {
            const q = jb >= 0 ? RS[jb * 3 + j] : j ? -1 : kb;
            if (q < 0) break;
            if (kind[p] === kind[q]) {
              many++;
              u = i;
              w = j;
            }
          }
        }
        if (many > 1) line = true;
        else {
          if (many === 0) {
            const x = P[ia] + ex / 2,
              y = P[ia + 1] + ey / 2,
              z = P[ia + 2] + ez / 2;
            if (ja >= 0) u = side(ja, x, y, z);
            if (jb >= 0) w = side(jb, x, y, z);
          }
          if (ja >= 0) {
            ka = RS[ja * 3 + u];
            lend(n0, ja * 3 + u);
          }
          if (jb >= 0) {
            kb = RS[jb * 3 + w];
            lend(n1, jb * 3 + w);
          }
        }
      }
      const ma = stuff[ka],
        mb = stuff[kb],
        same = n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2];
      ea = ex * n0[0] + ey * n0[1] + ez * n0[2];
      eb = ex * n1[0] + ey * n1[1] + ez * n1[2];
      if (!line && !again && kind[ka] !== kind[kb]) {
        const seen = ma !== mb && !(alike(ma, mb) && plainly(a) && plainly(b));
        if (
          seen ||
          (same < 0.93 &&
            softAt(Math.max(ka, kb), P[ia] + ex / 2, P[ia + 1] + ey / 2, P[ia + 2] + ez / 2) < l)
        ) {
          const v = border(a, b, ka, kb, seen);
          if (v >= 0) return v;
          return cut(a, b, true);
        }
      }
      if (!line && !rough && ja < 0 !== jb < 0) {
        const w = RW[ja >= 0 ? ja : jb];
        if (w > 0.02 && l > w * 1.5 * EASE)
          return born(a, b, ja >= 0 ? w / l : 1 - w / l, ja >= 0 ? ka : kb, true);
      }
      const kp = mats[ma].paint ? ka : mats[mb].paint ? kb : -1;
      if (kp >= 0 && (ma === mb || alike(ma, mb)) && !(line && RC[ja >= 0 ? ja : jb])) {
        const n = l > 0.12 ? 4 : l > 0.05 ? 2 : 1,
          snap = 0.007 / l;
        if (ja >= 0) {
          tone(ka, P[ia], P[ia + 1], P[ia + 2], n0[0], n0[1], n0[2]);
          put(0, mt.r, mt.g, mt.b);
        } else put(0, C[ia], C[ia + 1], C[ia + 2]);
        if (jb >= 0) {
          tone(kb, P[ib], P[ib + 1], P[ib + 2], n1[0], n1[1], n1[2]);
          put(n, mt.r, mt.g, mt.b);
        } else put(n, C[ib], C[ib + 1], C[ib + 2]);
        let all = 0,
          big = 0,
          at = 0;
        for (let i = 1; i < n; i++) {
          along(i / n);
          tone(kp, qx, qy, qz, mx, my, mz);
          put(i, mt.r, mt.g, mt.b);
        }
        for (let i = 0; i < n; i++) {
          const d = apart(i, i + 1);
          all += d;
          if (d > big) {
            big = d;
            at = i;
          }
        }
        if (big > 0.03 && (n < 4 || big > all * 0.45)) {
          // Perhaps an edge of a mark. The two ends of its ramp get a corner each.
          let e = 0;
          for (let c = 1; c < 3; c++)
            if (
              Math.abs(shades[at * 3 + 3 + c] - shades[at * 3 + c]) >
              Math.abs(shades[at * 3 + 3 + e] - shades[at * 3 + e])
            )
              e = c;
          const c0 = shades[at * 3 + e],
            c1 = shades[at * 3 + 3 + e],
            seek = (part, from) => {
              let lo = from,
                hi = (at + 1) / n;
              for (let i = 0; i < 5; i++) {
                const t = (lo + hi) / 2;
                along(t);
                tone(kp, qx, qy, qz, mx, my, mz);
                if ((Math.sqrt(e === 0 ? mt.r : e === 1 ? mt.g : mt.b) - c0) / (c1 - c0) < part)
                  lo = t;
                else hi = t;
              }
              return part < 0.5 ? lo : hi;
            };
          const t0 = seek(0.08, at / n),
            t1 = seek(0.92, t0);
          if (t1 - t0 < 0.7) {
            const v = t0 > snap ? born(a, b, t0, kp, false) : -1;
            if (t1 >= 1 - snap) return v;
            const w = born(a, b, t1, kp, false);
            if (v < 0) return w;
            note(v, b, w);
            return v;
          }
        }
        if (l > 0.05) {
          const i = n >> 1,
            d =
              n < 2
                ? 0
                : Math.max(
                    Math.abs(shades[i * 3] - (shades[0] + shades[n * 3]) / 2),
                    Math.abs(shades[i * 3 + 1] - (shades[1] + shades[n * 3 + 1]) / 2),
                    Math.abs(shades[i * 3 + 2] - (shades[2] + shades[n * 3 + 2]) / 2)
                  );
          if (d > (rough ? 0.05 : 0.018)) return born(a, b, 0.5, kp, false);
        }
      }
      const out = eb - ea,
        crease = (ja >= 0 && RC[ja] < 2) || (jb >= 0 && RC[jb] < 2),
        shine = !line && (glossy[ma] || glossy[mb]),
        plain = ka === kb && F[a] & F[b] & PURE;
      // Where shapes run into each other unevenly, and wherever a shine would show the smallest dent, the middle is looked at.
      if (
        !line &&
        !rough &&
        (shine
          ? l > 0.035 &&
            same < 0.9994 &&
            !(
              plain &&
              type[ka] === ELL &&
              list[ka][13] === list[ka][14] &&
              list[ka][13] === list[ka][15]
            )
          : !plain && !crease && l > 0.06 * EASE && same < 0.985 && Math.abs(ea + eb) > 0.05 * l)
      ) {
        along(0.5);
        use(b);
        skin(qx, qy, qz, 0.1);
        const hx = n0[0] + n1[0],
          hy = n0[1] + n1[1],
          hz = n0[2] + n1[2],
          off =
            (sx - (P[ia] + P[ib]) / 2) * mx +
            (sy - (P[ia + 1] + P[ib + 1]) / 2) * my +
            (sz - (P[ia + 2] + P[ib + 2]) / 2) * mz;
        if (
          (hx * mx + hy * my + hz * mz) / Math.sqrt(hx * hx + hy * hy + hz * hz) <
            (shine ? 0.9998 : 0.996) ||
          off > OFF ||
          off < -OFF * 3
        ) {
          const v = vertex(0, 0, 0);
          seat(v);
          open(v);
          dye(v, sk < 0 ? ka : sk);
          return v;
        }
        return -1;
      }
      // Only what stands out shows against the ground behind. In a fold a side may run a little wider.
      if (out > OFF * 8 || out < OFF * -14) return born(a, b, 0.5, ka, same < 0.9);
      if (l > 0.07 && Math.abs(O[a] - O[b]) > (rough ? 0.25 : 0.14)) {
        const v = born(a, b, 0.5, ka, false),
          was = (O[a] + O[b]) / 2;
        if (v === nv - 1) {
          open(v);
          if (Math.abs(O[v] - was) > (rough ? 0.08 : 0.04)) return v;
          nv--;
        }
      }
      return -1;
    }
    function halve(a, b) {
      if (a > b) {
        const c = a;
        a = b;
        b = c;
      }
      for (let e = head[a - base]; e >= 0; e = eNext[e]) if (eTo[e] === b) return eCut[e];
      return note(a, b, cut(a, b, false));
    }
    /** How badly two corners go together as the ends of one side. */
    function unlike(a, b) {
      const i = a * 3,
        j = b * 3,
        ja = J[a],
        jb = J[b];
      let q = 0.15 * Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2]);
      if (ja < 0 && jb < 0)
        return (
          q +
          Math.abs(C[i] - C[j]) +
          Math.abs(C[i + 1] - C[j + 1]) +
          Math.abs(C[i + 2] - C[j + 2]) +
          (stuff[H[a]] !== stuff[H[b]] ? 0.5 : 0) +
          0.6 * (1 - N[i] * N[j] - N[i + 1] * N[j + 1] - N[i + 2] * N[j + 2])
        );
      let many = 0;
      for (let e = 0; e < 3; e++) {
        const p = ja >= 0 ? RS[ja * 3 + e] : e ? -1 : H[a];
        if (p < 0) break;
        for (let f = 0; f < 3; f++) {
          const r = jb >= 0 ? RS[jb * 3 + f] : f ? -1 : H[b];
          if (r < 0) break;
          if (kind[p] === kind[r]) many++;
        }
      }
      return q + (many > 1 ? 0 : many ? 0.12 : 1);
    }
    /** Cut triangles until none asks for more. */
    function* refine(todo) {
      for (let round = 0; todo.length; round++) {
        const next = [];
        for (let i = 0; i < todo.length; i += 3) {
          let a = todo[i],
            b = todo[i + 1],
            c = todo[i + 2];
          work += 0.2;
          if (F[a] & F[b] & F[c] & DEEP || round >= ROUNDS) {
            triangle(a, b, c);
            continue;
          }
          let x = halve(a, b),
            y = halve(b, c),
            z = halve(c, a);
          const n = (x >= 0) + (y >= 0) + (z >= 0);
          if (work > REST) {
            yield;
            back();
          }
          if (n === 0) {
            triangle(a, b, c);
            continue;
          }
          if (n === 3) {
            next.push(a, x, z, x, b, y, z, y, c, x, y, z);
            continue;
          }
          // Turn it so that the first side is cut, and with two cuts the third as well.
          while (n === 1 ? x < 0 : y >= 0) {
            const e = a,
              f = x;
            a = b;
            b = c;
            c = e;
            x = y;
            y = z;
            z = f;
          }
          if (n === 1) next.push(a, x, c, x, b, c);
          else {
            next.push(a, x, z);
            if (unlike(x, c) <= unlike(b, z)) next.push(x, b, c, x, c, z);
            else next.push(x, b, z, b, c, z);
          }
        }
        todo = next;
      }
    }

    /** A solid that is one tube, such as a whisker or a brow: rings along its bone and a round end on either side. */
    function sweep(s) {
      const rings = [],
        tris = [];
      lf = na;
      near = room(near, na + s.n);
      for (let i = 0; i < s.n; i++) near[na++] = s.first + i;
      lt = na;
      for (let i = s.first; i < s.first + s.n; i++) {
        const a = list[i],
          X = a[16] - 2 * a[13],
          Y = a[17] - 2 * a[14],
          Z = a[18] - 2 * a[15],
          way = (t) => {
            const v = [a[13] + X * t, a[14] + Y * t, a[15] + Z * t],
              l = Math.hypot(...v) || 1;
            return v.map((e) => e / l);
          },
          w0 = way(0),
          w1 = way(1);
        const turn = Math.acos(
            Math.max(-1, Math.min(1, w0[0] * w1[0] + w0[1] * w1[1] + w0[2] * w1[2]))
          ),
          swell = Math.abs(a[19] - 2 * a[20] + a[21]) / 4,
          steps = Math.max(
            1,
            Math.ceil(
              Math.max(
                turn / (rough ? 0.6 : 0.3),
                Math.sqrt((turn * Math.hypot(a[16], a[17], a[18])) / 8 / OFF),
                Math.sqrt(swell / OFF)
              )
            )
          );
        for (let n = i === s.first ? 0 : 1; n <= steps; n++) {
          const t = n / steps,
            w = way(t);
          rings.push([
            a[1] + (2 * a[13] + X * t) * t,
            a[2] + (2 * a[14] + Y * t) * t,
            a[3] + (2 * a[15] + Z * t) * t,
            a[19] + (2 * (a[20] - a[19]) + (a[21] - 2 * a[20] + a[19]) * t) * t,
            ...w,
          ]);
        }
      }
      const cap = (e, d) => {
        const n = e[3] > 0.1 && !rough ? 2 : 1,
          out = [];
        for (let i = 1; i <= n; i++) {
          const t = ((i / (n + 1)) * Math.PI) / 2;
          out.push([
            e[0] + e[4] * d * e[3] * Math.sin(t),
            e[1] + e[5] * d * e[3] * Math.sin(t),
            e[2] + e[6] * d * e[3] * Math.sin(t),
            e[3] * Math.cos(t),
            e[4],
            e[5],
            e[6],
          ]);
        }
        return out;
      };
      const first = rings[0],
        last = rings[rings.length - 1],
        all = [...cap(first, -1).reverse(), ...rings, ...cap(last, 1)],
        widest = Math.max(...rings.map((e) => e[3])),
        n = Math.max(
          rough ? 5 : 6,
          Math.min(16, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - OFF / widest / 1.2))))
        );
      const on = (x, y, z) => {
        const v = vertex(x, y, z);
        settle(v, -1, -1, -1, 1);
        return v;
      };
      let u = Math.abs(first[5]) < 0.8 ? [0, 1, 0] : [1, 0, 0],
        was = -1;
      const pole = on(
        first[0] - first[4] * first[3],
        first[1] - first[5] * first[3],
        first[2] - first[6] * first[3]
      );
      for (const [x, y, z, r, tx, ty, tz] of all) {
        // Carried along without a twist, so the rings line up.
        const d = u[0] * tx + u[1] * ty + u[2] * tz;
        u = u.map((v, i) => v - d * [tx, ty, tz][i]);
        const l = Math.hypot(...u) || 1;
        u = u.map((v) => v / l);
        const w = [ty * u[2] - tz * u[1], tz * u[0] - tx * u[2], tx * u[1] - ty * u[0]],
          start = nv;
        for (let i = 0; i < n; i++) {
          const c = Math.cos((i / n) * 2 * Math.PI) * r,
            e = Math.sin((i / n) * 2 * Math.PI) * r;
          on(x + u[0] * c + w[0] * e, y + u[1] * c + w[1] * e, z + u[2] * c + w[2] * e);
        }
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          if (was < 0) tris.push(pole, start + j, start + i);
          else tris.push(was + i, was + j, start + j, was + i, start + j, start + i);
        }
        was = start;
      }
      const tip = on(
        last[0] + last[4] * last[3],
        last[1] + last[5] * last[3],
        last[2] + last[6] * last[3]
      );
      for (let i = 0; i < n; i++) tris.push(was + i, was + ((i + 1) % n), tip);
      return tris;
    }

    /** Covers a solid from a lattice of points, looked at only near the skin. */
    function* wrap(s) {
      const depth = Math.max(0, Math.min(LEVELS, Math.ceil(Math.log2(WIDE / s.fine) - 0.08))),
        u = WIDE / 2 ** depth,
        big = 2 ** depth,
        root = big * (s.n > 40 ? 8 : 4),
        [ox, oy, oz] = s.lo,
        K = table(Int32Array, 11),
        leaf = table(Uint8Array, 9),
        [rx, ry, rz] = [0, 1, 2].map((j) => Math.ceil((s.hi[j] - s.lo[j]) / (root * u))),
        nx = rx * root + 2,
        ny = ry * root + 2;
      // Every point of the lattice that was looked at: how far the skin is and which shape that is.
      let VK = new Int32Array(8192),
        VD = new Float32Array(8192),
        VS = new Int32Array(8192),
        mask = 8191,
        shift = 19,
        used = 0;
      const slot = (key) => {
        let i = Math.imul(key, 0x9e3779b1) >>> shift;
        while (VK[i] !== 0 && VK[i] !== key) i = (i + 1) & mask;
        return i;
      };
      function at(x, y, z) {
        const key = x + nx * (y + ny * z) + 1;
        let i = slot(key);
        if (VK[i] !== 0) return i;
        if (++used * 2 > mask) {
          const k = VK,
            d = VD,
            h = VS,
            n = k.length * 2;
          VK = new Int32Array(n);
          VD = new Float32Array(n);
          VS = new Int32Array(n);
          mask = n - 1;
          shift--;
          for (let j = 0; j < k.length; j++)
            if (k[j]) {
              const q = slot(k[j]);
              VK[q] = k[j];
              VD[q] = d[j];
              VS[q] = h[j];
            }
          i = slot(key);
        }
        VD[i] = field(near, lf, lt, ox + x * u, oy + y * u, oz + z * u, CAP);
        VK[i] = key;
        VS[i] = Sculpt.hit;
        work += 0.35;
        return i;
      }
      const cellKey = (x, y, z, e) => (x + nx * (y + ny * z)) * 5 + e + 1,
        d27 = new Float64Array(27),
        s27 = new Int32Array(27),
        d8 = new Float64Array(8),
        s8 = new Int32Array(8),
        stack = [];
      let cells = new Int32Array(5120),
        nc = 0;
      /** A cell the skin passes through gets one corner, in the middle of the places where its edges are crossed. */
      function cell(x, y, z, e) {
        let bits = 0;
        for (let i = 0; i < 8; i++) if (d8[i] < 0) bits |= 1 << i;
        if (bits === 0 || bits === 255) return;
        const w = 2 ** e * u;
        let px = 0,
          py = 0,
          pz = 0,
          n = 0,
          p = -1,
          q = -1,
          r = -1;
        for (let i = 0; i < 8; i++)
          for (let d = 1; d < 8; d <<= 1) {
            if (i & d || ((bits >> i) & 1) === ((bits >> (i | d)) & 1)) continue;
            const a = d8[i],
              b = d8[i | d],
              t = a / (a - b),
              h = (a < 0 ? -a : a) < (b < 0 ? -b : b) ? s8[i] : s8[i | d];
            px += (i & 1) + (d === 1 ? t : 0);
            py += ((i >> 1) & 1) + (d === 2 ? t : 0);
            pz += (i >> 2) + (d === 4 ? t : 0);
            n++;
            if (h < 0) continue;
            if (p < 0) p = h;
            else if (kind[h] !== kind[p]) {
              if (q < 0) q = h;
              else if (kind[h] !== kind[q] && r < 0) r = h;
            }
          }
        const v = vertex(
            ox + x * u + (px / n) * w,
            oy + y * u + (py / n) * w,
            oz + z * u + (pz / n) * w
          ),
          key = cellKey(x, y, z, e);
        K.put(K.slot(key), key, v + 1);
        cells = room(cells, nc * 5 + 5);
        cells[nc * 5] = x;
        cells[nc * 5 + 1] = y;
        cells[nc * 5 + 2] = z;
        cells[nc * 5 + 3] = e;
        cells[nc * 5 + 4] = bits;
        nc++;
        bx = ox + x * u + w / 2;
        by = oy + y * u + w / 2;
        bz = oz + z * u + w / 2;
        room3 = w * 0.6;
        settle(v, p, q, r, w);
        room3 = 0;
      }
      /** Whether more shapes than a cell can tell apart come together in a block. */
      function crowded(size) {
        let a = -1,
          b = -1,
          c = -1;
        for (let i = 0; i < 27; i++) {
          if (d27[i] > size || d27[i] < -size || s27[i] < 0) continue;
          const k = kind[s27[i]] + count;
          if (a < 0) a = k;
          else if (k !== a) {
            if (b < 0) b = k;
            else if (k !== b) {
              if (c < 0) c = k;
              else if (k !== c) return true;
            }
          }
        }
        return false;
      }
      const whole = na;
      near = room(near, na + s.n);
      for (let i = 0; i < s.n; i++) near[na++] = s.first + i;
      for (let z = 0; z < rz; z++)
        for (let y = 0; y < ry; y++)
          for (let x = 0; x < rx; x++) stack.push(x * root, y * root, z * root, root, whole, na);
      while (stack.length) {
        const to = stack.pop(),
          from = stack.pop(),
          w = stack.pop(),
          z = stack.pop(),
          y = stack.pop(),
          x = stack.pop(),
          h = w / 2,
          r = h * u * 1.7321,
          cx = ox + (x + h) * u,
          cy = oy + (y + h) * u,
          cz = oz + (z + h) * u;
        const d = field(near, from, to, cx, cy, cz, r * 1.2 + 0.02);
        work += 0.5;
        if (work > REST) {
          yield;
          back();
        }
        if (d > r * 1.12 || d < -r * 1.12) continue;
        // The shapes that matter here, and the finest cell that any of them asks for.
        const lim = 2.3 * h * u + 0.02,
          start = na;
        let want = WIDE;
        near = room(near, na + to - from);
        for (let n = from; n < to; n++) {
          const i = near[n],
            b = i * 4,
            X = cx - ball[b],
            Y = cy - ball[b + 1],
            Z = cz - ball[b + 2],
            q = lim + felt[i] + ball[b + 3];
          if (X * X + Y * Y + Z * Z > q * q) continue;
          const e = dist(i, cx, cy, cz);
          work += 0.1;
          if ((type[i] === ELL ? e * 0.7 : e - 0.03) > lim + felt[i]) continue;
          near[na++] = i;
          if (need[i] < want && e < r * 1.1 && e > -r * 1.1)
            want = Math.min(want, cellAt(i, cx, cy, cz));
        }
        lf = start;
        lt = na;
        if (na - start === to - from) {
          na = start;
          lf = from;
          lt = to;
        }
        let split = h > big || (h > 1 && h * u > 1.06 * want);
        if (!split) {
          // What lies deep inside another solid will never be seen.
          if (solids.length > 1 && !s.loose) {
            const e = map(cx, cy, cz);
            work++;
            if (e < -r * 1.6 && e < d - 0.02) continue;
          }
          let some = 0;
          for (let i = 0; i < 27; i++) {
            const q = at(x + (i % 3) * h, y + (((i / 3) | 0) % 3) * h, z + ((i / 9) | 0) * h);
            d27[i] = VD[q];
            s27[i] = VS[q];
            if (d27[i] < 0) some++;
          }
          split = h > 1 && h * u > 0.07 * LOOSE && crowded(h * u);
          if (!split) {
            const lv = Math.log2(h),
              key = cellKey(x, y, z, lv + 1);
            leaf.put(leaf.slot(key), key, 1);
            if (some === 0 || some === 27) continue;
            for (let i = 0; i < 8; i++) {
              const p = (i & 1) + (i & 2 ? 3 : 0) + (i & 4 ? 9 : 0);
              for (let j = 0; j < 8; j++) {
                const q = p + (j & 1) + (j & 2 ? 3 : 0) + (j & 4 ? 9 : 0);
                d8[j] = d27[q];
                s8[j] = s27[q];
              }
              cell(x + (i & 1 ? h : 0), y + (i & 2 ? h : 0), z + (i & 4 ? h : 0), lv);
            }
            continue;
          }
        }
        const f = lf,
          e = lt;
        for (let i = 0; i < 8; i++)
          stack.push(x + (i & 1 ? h : 0), y + (i & 2 ? h : 0), z + (i & 4 ? h : 0), h, f, e);
      }

      // ── four cells meet at every edge that crosses the skin: join their corners ──
      const p = [0, 0, 0],
        q = [0, 0, 0],
        quad = [0, 0, 0, 0],
        QE = [0, 1, 1, 0],
        QF = [0, 0, 1, 1],
        tris = [];
      const find = (x, y, z, e) => {
        const key = cellKey(x, y, z, e),
          i = K.slot(key);
        return K.has(i) ? K.get(i) - 1 : -1;
      };
      const crosses = (i, own, d) => {
        const b = cells[i * 5 + 4];
        return ((b >> own) & 1) !== ((b >> (own | (1 << d))) & 1);
      };
      for (let c = 0; c < nc; c++) {
        p[0] = cells[c * 5];
        p[1] = cells[c * 5 + 1];
        p[2] = cells[c * 5 + 2];
        const lv = cells[c * 5 + 3],
          bits = cells[c * 5 + 4],
          w = 2 ** lv;
        work += 0.5;
        if (work > REST) {
          yield;
          back();
        }
        for (let d = 0; d < 3; d++)
          for (let jk = 0; jk < 4; jk++) {
            const e = (d + 1) % 3,
              f = (d + 2) % 3,
              j = jk & 1,
              k = jk >> 1,
              a = (j << e) | (k << f),
              ina = (bits >> a) & 1;
            if (ina === ((bits >> (a | (1 << d))) & 1)) continue;
            const mine = j ? (k ? 2 : 1) : k ? 3 : 0,
              Ex = p[e] + j * w,
              Fx = p[f] + k * w;
            let skip = false;
            for (let t = 0; t < 4 && !skip; t++) {
              if (t === mine) {
                quad[t] = base + c;
                continue;
              }
              q[d] = p[d];
              q[e] = Ex - QE[t] * w;
              q[f] = Fx - QF[t] * w;
              if (q[e] < 0 || q[f] < 0) {
                quad[t] = -1;
                continue;
              }
              const own = (QE[t] << e) | (QF[t] << f);
              let v = find(q[0], q[1], q[2], lv);
              if (v >= 0) {
                if (t < mine && crosses(v - base, own, d)) skip = true;
                quad[t] = v;
                continue;
              }
              // A finer neighbour looks after its own shorter edges, as long as the skin crosses the very piece that it has.
              for (let lw = lv - 1; lw >= 0 && !skip; lw--) {
                const s2 = 2 ** lw;
                q[e] = Ex - QE[t] * s2;
                q[f] = Fx - QF[t] * s2;
                for (let n = 0; n < w && !skip; n += s2) {
                  q[d] = p[d] + n;
                  const i = find(q[0], q[1], q[2], lw) - base;
                  if (i >= 0 && crosses(i, own, d)) skip = true;
                }
              }
              if (skip) break;
              const E0 = Ex - QE[t] * w,
                F0 = Fx - QF[t] * w;
              let lone = -1;
              for (let lw = lv; lw <= depth && v < 0; lw++) {
                const s2 = 2 ** lw;
                q[d] = Math.floor(p[d] / s2) * s2;
                q[e] = Math.floor(E0 / s2) * s2;
                q[f] = Math.floor(F0 / s2) * s2;
                v = find(q[0], q[1], q[2], lw);
                const s3 = s2 * 2,
                  key = cellKey(
                    Math.floor(q[0] / s3) * s3,
                    Math.floor(q[1] / s3) * s3,
                    Math.floor(q[2] / s3) * s3,
                    lw + 1
                  );
                if (v < 0 && lone < 0 && leaf.has(leaf.slot(key))) lone = lw;
              }
              if (v < 0) {
                // The skin only grazes this neighbour, whose own corners never saw that. It gets a corner after all, or there would be a hole.
                const lw = lone < 0 ? lv : lone,
                  s2 = 2 ** lw;
                q[d] = Math.floor(p[d] / s2) * s2;
                q[e] = Math.floor(E0 / s2) * s2;
                q[f] = Math.floor(F0 / s2) * s2;
                const key = cellKey(q[0], q[1], q[2], lw),
                  cx0 = q[0],
                  cy0 = q[1],
                  cz0 = q[2];
                use(base + c);
                q[d] = p[d];
                q[e] = Ex;
                q[f] = Fx;
                const f0 = VD[at(q[0], q[1], q[2])];
                q[d] += w;
                const f1 = VD[at(q[0], q[1], q[2])];
                q[d] = p[d] + (w * f0) / (f0 - f1 || 1);
                v = vertex(ox + q[0] * u, oy + q[1] * u, oz + q[2] * u);
                K.put(K.slot(key), key, v + 1);
                settle(v, -1, -1, -1, w * u);
                // From here on that is a cell like any other, with edges of its own to look after, unless nobody can see that place.
                let own8 = 0;
                if (!(F[v] & DEEP))
                  for (let i = 0; i < 8; i++) {
                    use(base + c);
                    if (
                      VD[
                        at(cx0 + (i & 1 ? s2 : 0), cy0 + (i & 2 ? s2 : 0), cz0 + (i & 4 ? s2 : 0))
                      ] < 0
                    )
                      own8 |= 1 << i;
                  }
                cells = room(cells, nc * 5 + 5);
                cells[nc * 5] = cx0;
                cells[nc * 5 + 1] = cy0;
                cells[nc * 5 + 2] = cz0;
                cells[nc * 5 + 3] = lw;
                cells[nc * 5 + 4] = own8;
                nc++;
                if (lw === lv && t < mine && crosses(nc - 1, own, d)) {
                  skip = true;
                  break;
                }
              }
              quad[t] = v;
            }
            if (skip) continue;
            const c4 = [];
            for (let t = 0; t < 4; t++) {
              const v = quad[ina ? t : 3 - t];
              if (v >= 0 && !c4.includes(v)) c4.push(v);
            }
            if (c4.length === 3) tris.push(c4[0], c4[1], c4[2]);
            else if (c4.length === 4) {
              if (unlike(c4[0], c4[2]) <= unlike(c4[1], c4[3]))
                tris.push(c4[0], c4[1], c4[2], c4[0], c4[2], c4[3]);
              else tris.push(c4[1], c4[2], c4[3], c4[1], c4[3], c4[0]);
            }
          }
      }
      return tris;
    }

    for (const s of solids) {
      if (s.lo[0] > 1e8) continue;
      // Eyes, pads and other little things lie in thin layers, so they are cut with care in a coarse figure too.
      const careful =
        !rough ||
        (s.n < 7 && Math.max(s.hi[0] - s.lo[0], s.hi[1] - s.lo[1], s.hi[2] - s.lo[2]) < 2.4);
      OFF = careful ? 0.005 * EASE : 0.02 * again;
      SHORT = careful ? 0.02 : 0.07;
      SNAP = careful ? 0.012 : 0.04;
      ROUNDS = careful ? 8 : 4;
      solid = s;
      hair = s.hair;
      Sculpt.cast(!hair);
      base = nv;
      head.fill(-1);
      ne = 0;
      yield* refine(s.tube ? sweep(s) : yield* wrap(s));
    }
    hair = true;
    Sculpt.cast(false);

    /** The soft shadow on the ground, as the finished picture has. */
    function* ground() {
      const n = 64,
        { lo, hi } = g,
        x0 = lo[0] - 3,
        z0 = lo[2] - 3,
        width = Math.max(hi[0] - lo[0], hi[2] - lo[2]) + 6,
        c = width / (n - 1);
      let a = new Float32Array(n * n);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const x = x0 + i * c,
            z = z0 + j * c;
          let near = 0,
            res = 1;
          work += 1;
          // The highest look comes first: when that is clear, so are the ones below.
          for (const [h, w] of [
            [1.45, 0.14],
            [0.9, 0.2],
            [0.45, 0.26],
            [0.12, 0.42],
          ]) {
            const d = g.wide(x, h, z);
            work++;
            if (d >= h) break;
            near += w * (1 - Math.max(0, d) / h);
          }
          if (x > lo[0] && x < hi[0] && z > lo[2] && z < hi[2])
            for (let k = 0, t = 0.1, was = 1e9; k < 70 && t < 5; k++) {
              const d = map(x, 0.02 + t, z);
              work++;
              if (Sculpt.hit >= 0) {
                const h = (d * d) / (2 * was),
                  e = d < 0 ? 0 : Math.sqrt(Math.max(0, d * d - h * h)),
                  q = Math.max(e / Math.max(0.02, t - h), step01(0, 0.36, d));
                if (q < res) res = q;
                if (res < 0.01) {
                  res = 0;
                  break;
                }
              }
              was = d;
              t += Math.max(0.035, Math.min(d * 0.7, 0.5), d - 0.4); // nothing further than that counts
            }
          a[j * n + i] =
            Math.min(0.72, 0.5 * near + 0.24 * (1 - res * res * (3 - 2 * res))) * L.dark;
          if (work > REST) {
            yield;
            back();
          }
        }
      for (let pass = 0; pass < 3; pass++) {
        const b = a.slice();
        for (let j = 1; j < n - 1; j++)
          for (let i = 1; i < n - 1; i++) {
            const q = j * n + i;
            b[q] =
              (a[q] * 4 +
                (a[q - 1] + a[q + 1] + a[q - n] + a[q + n]) * 2 +
                a[q - n - 1] +
                a[q - n + 1] +
                a[q + n - 1] +
                a[q + n + 1]) /
              16;
          }
        a = b;
      }
      return {
        size: n,
        x: x0,
        z: z0,
        width,
        shade: Uint8Array.from(a, (v) => Math.round(v * 255)),
        ink: o.ink || '#062a22',
      };
    }
    const floor = o.shadow === false ? null : yield* ground();

    // ── hand over what is used ──
    const place = new Int32Array(nv).fill(-1);
    let n = 0;
    for (let i = 0; i < nt * 3; i++) if (place[T[i]] < 0) place[T[i]] = n++;
    const position = new Float32Array(n * 3),
      normal = new Int8Array(n * 4),
      color = new Uint8Array(n * 4),
      finish = new Uint8Array(n * 4),
      index = new Uint32Array(nt * 3),
      D = cam.D,
      deg = 180 / Math.PI;
    for (let i = 0; i < nt * 3; i++) index[i] = place[T[i]];
    for (let v = 0; v < nv; v++) {
      const at = place[v];
      if (at < 0) continue;
      const i = v * 3,
        j = at * 4,
        k = H[v],
        M = mats[stuff[k]],
        over = Math.max(1, C[i], C[i + 1], C[i + 2]),
        part = list[k][PART];
      for (let e = 0; e < 3; e++) {
        position[at * 3 + e] = P[i + e];
        normal[j + e] = Math.round(N[i + e] * 127);
        color[j + e] = SRGB[Math.round(clamp01(C[i + e] / over) * 4096)];
      }
      normal[j + 3] = list[k][35]
        ? -1 - Math.round(clamp01(O[v]) * 126)
        : Math.round(clamp01(O[v]) * 127);
      color[j + 3] = part ? part - 1 : 255;
      finish[j] = Math.min(255, Math.round(M.spec * 128));
      finish[j + 1] = Math.round(clamp01(M.soft) * 255);
      finish[j + 2] = Math.round(clamp01(M.skin || 0) * 255);
      finish[j + 3] = Math.round(clamp01(M.fill || 0) * 255);
    }
    return {
      at: cam.C.slice(),
      eye: Studio.FAR,
      flip: cam.m < 0,
      from: [Math.atan2(-D[0], D[2]) * deg, Math.asin(Math.max(-1, Math.min(1, D[1]))) * deg],
      parts: parts || [],
      position,
      normal,
      color,
      finish,
      index,
      light: { ...L },
      floor,
    };
  }

  /**
   * The posed figure of a scene as triangles, or null when `alive` says that nobody wants them any more.
   * `o` holds what the finished picture is painted with, { shadow, light, ink }, and `fine`: false for a coarser
   * figure that is there several times sooner.
   */
  async function of(scene, alive, o = {}) {
    for (let ease = 1; ; ease *= 1.8) {
      const job = build(scene, o, ease);
      let step = job.next();
      for (; !step.done; step = job.next()) {
        Sculpt.alone(-1);
        Sculpt.cast(false);
        if ((await alive()) === false) return null;
      }
      Sculpt.alone(-1);
      Sculpt.cast(false);
      // Short numbers can name this many corners. A figure that needs more is made again with wider sides.
      if (step.value.position.length <= MOST * 3 || ease > 6) return step.value;
      if ((await alive()) === false) return null;
    }
  }
  return { of };
})();

// ── the 3D stage ─────────────────────────────────────────────────────────────
// Builds the posed figure, works out what the page shows of it, and hands back the drawing with one picture in
// it and the handles the canvas needs to turn and pose the animal.
const Stage = (() => {
  const { frame, at, dir } = Sculpt,
    { S } = Flat,
    n1 = Trace.n1,
    n2 = (v) => +v.toFixed(2),
    // The camera looks at a point six units up; that is where the flat drawing has it too.
    MID = 405;

  /** How far a set of parts reaches in the picture: [x0, y0, x1, y1] in units, y up. */
  function reach(parts, cam) {
    const o = [1e9, 1e9, -1e9, -1e9],
      add = (p, rx, ry) => {
        const q = cam.see(p);
        o[0] = Math.min(o[0], q[0] - rx);
        o[1] = Math.min(o[1], q[1] - ry);
        o[2] = Math.max(o[2], q[0] + rx);
        o[3] = Math.max(o[3], q[1] + ry);
      },
      dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const e of parts) {
      if (e.t === 'E') {
        const spread = (axis) =>
          Math.hypot(...[0, 1, 2].map((i) => dot(e.f.slice(i * 3, i * 3 + 3), axis) * e.r[i]));
        add(e.f.slice(9), spread(cam.R), spread(cam.U));
      } else for (const p of e.p) add(p, p[3], p[3]);
    }
    return o;
  }

  /** The view a figure is set up in. How large it is and where it stands are worked out there, once. */
  const HOME = [11, 8],
    homes = new Map();
  const X = (x) => 400 + S * x,
    Y = (y) => MID - S * y,
    boxed = (b) => [X(b.x0), Y(b.y1), X(b.x1), Y(b.y0)],
    eyeOn = (st, turn, height, p) =>
      Studio.camera({
        yaw: turn,
        pitch: height,
        flip: st.flip,
        at: [st.flip ? -p[0] : p[0], p[1], p[2]],
      }),
    see = (cam) => (p) => {
      const q = cam.see(p);
      return [X(q[0]), Y(q[1])];
    };

  /**
   * The figure as it stands in its own view, and the point it turns about: the middle of the figure, or of its head
   * when the picture is cropped. Every other view keeps that size and that point, so an animal turned by hand stays
   * where it is and neither grows nor shrinks.
   */
  function home(sp, st, q) {
    const key = q.who,
      kept = key && homes.get(key);
    if (kept) return kept;
    const from = eyeOn(st, ...HOME, [0, 6, 0]),
      J = Page.solve(sp, st, see(from)),
      // Choose once in the home view so the lamps never swap sides during a turn.
      nose = from.see(at(J.head, 0, 0, 1)),
      facesRight = (nose[0] - from.see(J.head.slice(9))[0]) * from.m > 0,
      light = st.light === 'drama' && facesRight ? 'dramaRight' : st.light,
      { m, F } = Clay.build(J, { ...st, light, cam: from }, q.c),
      g = Sculpt.compile(m),
      pivot =
        st.framing === 'full' ? [0, 1, 2].map((i) => (g.lo[i] + g.hi[i]) / 2) : J.head.slice(9),
      cam = eyeOn(st, ...HOME, pivot),
      mask = Studio.mask(g, m, cam),
      hb = reach([...F.skull, ...F.ears.flatMap((e) => e.p)], cam),
      h = cam.see(J.head.slice(9)),
      fig = {
        box: boxed(mask.box),
        head: [X(h[0]), Y(h[1])],
        ...Page.holds(sp, J, st, see(cam)),
        headBox: [X(hb[0]), Y(hb[3]), X(hb[2]), Y(hb[1])],
        tall: Page.tall(sp),
        upper: (y) => {
          Sculpt.use(g, m);
          const b = mask.within(-1e9, 1e9, (MID - y) / S, 1e9);
          return [X(b.x0), Y(b.y1), X(b.x1)];
        },
      };
    if (st.shadow) fig.box = Page.join(fig.box, boxed(Studio.under(m, cam)));
    const made = { J, pivot, fig, light };
    if (key) homes.set(key, made);
    if (homes.size > 4) homes.delete(homes.keys().next().value);
    return made;
  }

  /** Seen from high above or far below, a few figures reach past the picture. Those stand back just far enough to fit. */
  function inside(lay, b, W, H) {
    const m = 0.015 * Math.min(W, H),
      s = Math.min(1, (W - 2 * m) / (lay.k * (b[2] - b[0])), (H - 2 * m) / (lay.k * (b[3] - b[1]))),
      k = lay.k * s,
      put = (o, mid, a, z, size) => {
        const from = o + (lay.k - k) * mid;
        return from + Math.max(0, m - from - k * a) - Math.max(0, from + k * z - (size - m));
      };
    return { ...lay, k, x: put(lay.x, 400, b[0], b[2], W), y: put(lay.y, MID, b[1], b[3], H) };
  }

  /** Everything about a picture except its pixels. */
  function scene(sp, st, q) {
    const { W, H, c } = q,
      { J, pivot, fig, light } = home(sp, st, q),
      cam = eyeOn(st, st.orbit, st.elevation, pivot),
      { m, mats, F, eyes, ink } = Clay.build(J, { ...st, light, cam }, c);
    if (st.framing === 'peek' && st.edge.some(Boolean)) {
      // Fingers over the edge of the picture, on a board that faces the viewer.
      const y = (MID - fig.ledge) / S,
        s = sp.hand || 0.9,
        w = s * 0.4,
        board = [...cam.R, ...cam.U, ...cam.D, ...J.head.slice(9)],
        n = mats.push({ c: Studio.lin(sp.primary || sp.paw || sp.fur), soft: 0.55, spec: 0.6, skin: 1 }) - 1,
        near = sp.c + 0.7;
      [-1, 1].forEach((d, i) => {
        if (!st.edge[i]) return;
        const x = (d * (st.flip ? -1 : 1) * fig.grip) / S;
        m.solid(0.05);
        for (const j of sp.tako ? [0] : [-1, 0, 1]) {
          const r = sp.tako ? s * 0.46 : w * 0.52,
            up = s * (sp.tako ? 0.5 : 0.24 - Math.abs(j) * 0.08);
          m.tube(frame(board, x + j * w * 0.96, y, near), n, [
            [0, -1, -0.5, r],
            [0, up, -0.25, r],
            [0, up * 0.8, 0.3, r],
            [0, -1, 0.45, r * 0.92],
          ]);
        }
      });
    }
    const g = Sculpt.compile(m),
      mask = Studio.mask(g, m, cam),
      set = Page.moved(
        Page.place(
          { ...fig, look: st.gaze[0] + Math.sin((st.orbit * Math.PI) / 180) * 1.2 },
          { framing: st.framing, words: q.words, kind: q.kind, flip: st.flip },
          W,
          H
        ),
        q.figure,
        st.framing,
        W,
        H
      ),
      lay = st.framing === 'full' && !q.words && !set.go ? inside(set, boxed(mask.box), W, H) : set;
    // The part of the canvas that has anything in it, in units.
    const room = 0.2,
      a = {
        x0: mask.box.x0 - room,
        x1: mask.box.x1 + room,
        y0: mask.box.y0 - room,
        y1: mask.box.y1 + room,
      };
    if (st.shadow && cam.D[1] > -0.02) {
      const f = Studio.ground(g, cam);
      a.x0 = Math.min(a.x0, f.x0);
      a.x1 = Math.max(a.x1, f.x1);
      a.y0 = Math.min(a.y0, f.y0);
      a.y1 = Math.max(a.y1, f.y1);
    }
    // Set on whole pixels of the canvas, so a picture painted at one or two times its size is never resampled unevenly.
    const cx = (u) => lay.x + lay.k * (400 + S * u),
      cy = (u) => lay.y + lay.k * (MID - S * u),
      left = Math.max(0, Math.floor(cx(a.x0))),
      top = Math.max(0, Math.floor(cy(a.y1))),
      spot = {
        x: left,
        y: top,
        w: Math.max(1, Math.min(Math.ceil(W), Math.ceil(cx(a.x1))) - left),
        h: Math.max(1, Math.min(Math.ceil(H), Math.ceil(cy(a.y0))) - top),
      },
      one = lay.k * S; // canvas pixels to the unit
    const win = {
      x: (left - cx(0)) / one,
      y: (cy(0) - top) / one,
      w: spot.w / one,
      h: spot.h / one,
    };
    const whole = { x: a.x0, y: a.y1, w: a.x1 - a.x0, h: a.y1 - a.y0 },
      out = {
        solid: [cx(mask.box.x0), cy(mask.box.y1), cx(mask.box.x1), cy(mask.box.y0)],
        g,
        m,
        mats,
        cam,
        light,
        lay,
        win,
        whole,
        spot,
        one,
        ink,
        hold: handles(sp, st, J, F, eyes, pivot),
        board: st.prop === 'sign' ? sign(J, cam, st) : null,
        plane: st.prop === 'sign' ? plane(J, st) : '',
        view: [st.orbit, st.elevation, one, cx(0), cy(0), ...lay.hold]
          .map((v) => +v.toFixed(3))
          .join(' '),
      };
    return out;
  }

  /** Where the canvas may take hold of the animal. Laid out unmirrored; the mirror is put round them. */
  function handles(sp, st, J, F, eyes, pivot) {
    const cam = Studio.camera({ yaw: st.orbit, pitch: st.elevation, at: pivot }),
      out = [],
      spot = (p) => {
        const q = cam.see(p);
        return [400 + S * q[0], MID - S * q[1]];
      },
      joint = (id, pivot, c, r) =>
        out.push(
          '<g data-pose-joint="' +
            id +
            ' ' +
            pivot.map(n1).join(' ') +
            '"><circle cx="' +
            n1(c[0]) +
            '" cy="' +
            n1(c[1]) +
            '" r="' +
            n1(r * S) +
            '" fill="transparent"/></g>'
        );
    if (Math.cos((st.orbit * Math.PI) / 180) > 0.2) {
      if (J.tail && st.wear !== 'cape') joint('tail', spot(J.tail[1]), spot(J.tail[7]), 0.9);
      joint('headTilt', spot(J.nape), spot(J.head.slice(9)), sp.b * 0.96);
      if (st.framing === 'full' && st.holds !== 2)
        for (const [i, id] of ['armNearAngle', 'armFarAngle'].entries())
          joint(id, spot(J.arms[i].shoulder), spot(J.arms[i].wrist), 0.72);
    }
    for (const e of eyes) {
      const z = dir(e.f, 0, 0, 1);
      if (z[0] * cam.D[0] + z[1] * cam.D[1] + z[2] * cam.D[2] < 0.35) continue;
      const p = spot(at(e.f, 0, 0, e.R)),
        r = sp.eye.r * S;
      out.push(
        '<g data-pose-gaze="eyeX eyeY ' +
          n1((st.flip ? -1 : 1) * r * 0.3) +
          ' ' +
          n1(r * 0.3) +
          '"><g data-pose-pupil=""><circle cx="' +
          n1(p[0]) +
          '" cy="' +
          n1(p[1]) +
          '" r="' +
          n1(r * 0.95) +
          '" fill="transparent"/></g></g>'
      );
    }
    const art = out.join('');
    return st.flip ? '<g transform="matrix(-1 0 0 1 800 0)">' + art + '</g>' : art;
  }

  /** How the words lie on a held board, or null where its face is turned away. */
  function sign(J, cam, st) {
    const f = J.both,
      n = dir(f, 0, 0, 1);
    if (n[0] * cam.D[0] + n[1] * cam.D[1] + n[2] * cam.D[2] < 0.3) return null;
    const s = st.flip ? -1 : 1,
      o = cam.see(at(f, 0, 0, 0.18)),
      a = cam.see(at(f, s, 0, 0.18)),
      b = cam.see(at(f, 0, -1, 0.18));
    return (
      'matrix(' +
      [a[0] - o[0], o[1] - a[1], b[0] - o[0], o[1] - b[1]].map((v) => v.toFixed(4)).join(' ') +
      ' ' +
      n1(400 + S * o[0]) +
      ' ' +
      n1(MID - S * o[1]) +
      ')'
    );
  }

  /** The same board in the figure's own space, for a page that turns the figure itself: where the words begin, then one step across and one down. */
  function plane(J, st) {
    const f = J.both,
      s = (st.flip ? -1 : 1) / S;
    return [...at(f, 0, 0, 0.18), ...dir(f, s, 0, 0), ...dir(f, 0, -1 / S, 0)]
      .map((v) => +v.toFixed(5))
      .join(' ');
  }

  /** The views a page offers by name: turn and height, in degrees. */
  const VIEWS = {
    front: [0, 8],
    'three-quarter': [40, 8],
    side: [90, 8],
    back: [180, 8],
    high: [25, 45],
    low: [20, -25],
  };

  /**
   * The drawing round a picture. `model` is the name of the triangles the page has of this figure, empty while they are
   * being made and left out for a page that did not ask. A picture that is not the finished one says so.
   */
  function draw(q, shot, model) {
    const { scene: s, url } = shot,
      { x, y, w, h } = shot.spot || s.spot,
      under =
        '<image x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        w +
        '" height="' +
        h +
        '" preserveAspectRatio="none" href="' +
        url +
        '"/>',
      art =
        (s.board && q.sign
          ? '<g transform="' +
            s.board +
            '" pointer-events="none">' +
            Page.onSign(q.sign, q.face) +
            '</g>'
          : '') + s.hold,
      // Lettering for a page that turns the figure itself. In the drawing it is only the place where those words go.
      flat = s.plane && q.sign ? ' data-pose-plane="' + s.plane + '"' : '';
    return Page.sheet({
      ...q,
      lay: s.lay,
      under,
      art: flat ? art.replace(' pointer-events="none"', ' pointer-events="none"' + flat) : art,
      attrs:
        ' data-pose-live="" data-pose-orbit="orbit elevation ' +
        (q.flip ? '-' : '') +
        '0.45 0.35" data-pose-move="figure" data-pose-view="' +
        s.view +
        '" data-pose-rest="' +
        HOME.join(' ') +
        ' 1 0 0" data-pose-views="' +
        Object.entries(VIEWS)
          .map(([k, v]) => k + ' ' + v.join(' '))
          .join(' ') +
        '"' +
        (model === undefined ? '' : ' data-pose-model="' + model + '"') +
        (shot.done ? '' : ' data-pose-draft=""'),
    });
  }

  // ── the figure as triangles ────────────────────────────────────────────────
  const base64 = (list) => {
    const b = new Uint8Array(list.buffer, list.byteOffset, list.byteLength);
    let t = '';
    for (let i = 0; i < b.length; i += 0x8000)
      t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(t);
  };
  /** The figure in its own view with nothing on it that depends on where it is seen from. */
  function figure(sp, st, q) {
    const { J, pivot, light } = home(sp, st, q),
      cam = eyeOn(st, ...HOME, pivot),
      { m, mats, parts } = Clay.build(J, { ...st, light, cam, whole: true }, q.c);
    return { g: Sculpt.compile(m), m, mats, cam, parts, light };
  }
  /** Triangles as text, which is all a tool can hand its page: a line of JSON, then a line for each list of numbers. */
  function packed(t, key) {
    const n = t.position.length / 3,
      step = 1 / 2000,
      rows = [],
      at = new Map(),
      finish = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const row = t.finish.subarray(i * 4, i * 4 + 4),
        name = row.join(' ');
      if (!at.has(name)) {
        at.set(name, Math.min(255, rows.length));
        if (rows.length < 256) rows.push([...row]);
      }
      finish[i] = at.get(name);
    }
    const { shade, ...floor } = t.floor || {};
    return [
      JSON.stringify({
        v: 1,
        key,
        at: t.at,
        eye: t.eye,
        flip: t.flip,
        yaw: 0,
        step,
        light: t.light,
        floor: t.floor ? floor : null,
        finish: rows,
        parts: t.parts,
        from: t.from,
      }),
      base64(Int16Array.from(t.position, (v) => Math.round(v / step))),
      base64(t.normal),
      base64(t.color),
      base64(finish),
      base64(n > 65535 ? Uint32Array.from(t.index) : Uint16Array.from(t.index)),
      shade ? base64(shade) : '',
    ].join('\n');
  }

  // ── pictures ───────────────────────────────────────────────────────────────
  const CRC = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    CRC[i] = c >>> 0;
  }
  function chunk(name, data) {
    const o = new Uint8Array(data.length + 12),
      v = new DataView(o.buffer);
    v.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) o[4 + i] = name.charCodeAt(i);
    o.set(data, 8);
    let c = 0xffffffff;
    for (let i = 4; i < data.length + 8; i++) c = CRC[(c ^ o[i]) & 255] ^ (c >>> 8);
    v.setUint32(data.length + 8, (c ^ 0xffffffff) >>> 0);
    return o;
  }
  function pngOf(w, h, body) {
    const head = new Uint8Array(13),
      v = new DataView(head.buffer);
    v.setUint32(0, w);
    v.setUint32(4, h);
    head[8] = 8;
    head[9] = 6;
    const parts = [
        Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
        chunk('IHDR', head),
        chunk('IDAT', body),
        chunk('IEND', new Uint8Array(0)),
      ],
      o = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let i = 0;
    for (const p of parts) {
      o.set(p, i);
      i += p.length;
    }
    return o;
  }
  function rowsOf(img) {
    const s = img.width * 4,
      o = new Uint8Array((s + 1) * img.height),
      d = img.data;
    for (let y = 0; y < img.height; y++) {
      const i = y * s,
        q = i + y;
      o[q] = 1;
      for (let x = 0; x < s; x++) o[q + 1 + x] = d[i + x] - (x < 4 ? 0 : d[i + x - 4]);
    }
    return o;
  }
  /** A PNG without waiting for anything: bigger, but there at once. For the quick look while a slider moves. */
  function pngNow(img) {
    const raw = rowsOf(img),
      n = Math.ceil(raw.length / 65535),
      z = new Uint8Array(raw.length + n * 5 + 6);
    let o = 2,
      a = 1,
      b = 0;
    z[0] = 0x78;
    z[1] = 1;
    for (let i = 0; i < n; i++) {
      const p = raw.subarray(i * 65535, (i + 1) * 65535),
        l = p.length;
      z[o] = i === n - 1 ? 1 : 0;
      z[o + 1] = l & 255;
      z[o + 2] = l >> 8;
      z[o + 3] = ~l & 255;
      z[o + 4] = (~l >> 8) & 255;
      z.set(p, o + 5);
      o += l + 5;
    }
    for (let i = 0; i < raw.length; i++) {
      a += raw[i];
      b += a;
      if ((i & 2047) === 2047) {
        a %= 65521;
        b %= 65521;
      }
    }
    a %= 65521;
    b %= 65521;
    z[o] = b >> 8;
    z[o + 1] = b & 255;
    z[o + 2] = a >> 8;
    z[o + 3] = a & 255;
    return pngOf(img.width, img.height, z);
  }
  async function pngSmall(img) {
    const h = typeof host !== 'undefined' ? host : null;
    if (typeof CompressionStream === 'function') {
      const s = new CompressionStream('deflate'),
        w = s.writable.getWriter(),
        r = s.readable.getReader(),
        out = [];
      w.write(rowsOf(img)).catch(() => {});
      w.close().catch(() => {});
      let n = 0;
      for (;;) {
        const { value, done } = await r.read();
        if (done) break;
        out.push(value);
        n += value.length;
      }
      const z = new Uint8Array(n);
      let i = 0;
      for (const p of out) {
        z.set(p, i);
        i += p.length;
      }
      return pngOf(img.width, img.height, z);
    }
    if (h?.raster?.encode) {
      const r = await h.raster.encode(
        { width: img.width, height: img.height, data: img.data },
        { format: 'png' }
      );
      return r.bytes;
    }
    return pngNow(img);
  }
  function dataUrl(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:image/png;base64,' + btoa(s);
  }
  return { scene, draw, figure, packed, pngNow, pngSmall, dataUrl };
})();

// ── a 3D picture ─────────────────────────────────────────────────────────────
// A quick look comes first, so the animal moves with the hand on a slider, then the finished picture. A newer
// request stops an older one part way; a second request for the same picture joins the one under way.
const SLICE = 16,
  REST = 110,
  KEPT = 6;
let asked = 0,
  job = null;
const shots = new Map();
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
// A timer, not scheduler.yield: the page has to get its frames and pointer moves in between.
const breathe = (ms) => new Promise((done) => setTimeout(done, ms || 0));

// A page that can draw triangles gets the figure as triangles too, and turns that under the hand while the picture here
// waits its turn. They belong to the figure and not to the view, so turning never makes them again.
let resting = 0, // a hand is on the figure, until this moment at the latest
  carving = null,
  latest = null;
const models = new Map();
/** The triangles of this figure, a rough set first. Answers null when another figure is wanted before they are ready. */
function model(q, sp, st, told) {
  const kept = models.get(q.who);
  if (kept && kept.fine) {
    carving = null;
    return Promise.resolve(kept);
  }
  if (carving && carving.who === q.who) {
    carving.told = told;
    return carving.made;
  }
  const now = (carving = { who: q.who, told, made: null });
  let since = clock();
  const alive = async () => {
    if (clock() - since > (clock() < resting ? 6 : SLICE)) {
      await breathe();
      since = clock();
    }
    return carving === now;
  };
  const carve = async () => {
    const scene = Stage.figure(sp, st, q);
    let made = null;
    for (const fine of [false, true]) {
      const t = await Mesh.of(scene, alive, {
        shadow: st.shadow,
        light: scene.light,
        ink: '#1b2036',
        fine,
      });
      if (!t || carving !== now) return null;
      const key = Page.tagOf(q.who).slice(1) + (fine ? '-fine' : '-rough');
      made = { key, fine, text: Stage.packed(t, key) };
      models.set(q.who, made);
      if (models.size > 3) models.delete(models.keys().next().value);
      if (!fine) now.told();
      await breathe();
    }
    return made;
  };
  now.made = carve().finally(() => {
    if (carving === now) carving = null;
  });
  return now.made;
}

/** The 3D picture for these inputs, or null when something newer has taken over. */
async function picture(key, q, sp, st, waits, limit, report, hands) {
  const t0 = clock(),
    kept = shots.get(key);
  if (kept) {
    asked++;
    job = null;
    shots.delete(key);
    shots.set(key, kept);
    return kept;
  }
  let now = job;
  if (now && now.key === key) {
    if (report) {
      now.show = report;
      if (now.last) report(now.last);
    }
  } else {
    now = job = { key, turn: ++asked, show: report, last: null };
    const over = () => {
      if (job === now) job = null;
    };
    now.shot = shoot(now, q, sp, st, waits, limit, hands);
    now.shot.then((shot) => {
      over();
      if (!shot) return;
      shots.set(key, shot);
      if (shots.size > KEPT) shots.delete(shots.keys().next().value);
    }, over);
  }
  if (!limit || !now.last) return now.shot;
  // A hook that runs over is stopped for good, so near the end it hands over the best picture so far.
  let bell = 0;
  const best = new Promise((done) => {
    bell = setTimeout(() => done(now.last), Math.max(0, limit * 1.15 - (clock() - t0)));
  });
  return Promise.race([now.shot, best]).finally(() => clearTimeout(bell));
}
async function shoot(now, q, sp, st, waits, limit, hands) {
  const start = clock(),
    stale = () => now.turn !== asked,
    scene = Stage.scene(sp, st, q),
    { spot } = scene,
    area = spot.w * spot.h,
    side = Math.max(q.W, q.H),
    // `times` is how many pixels of the picture go to one of the canvas, each way.
    paint = (times, more) =>
      Studio.render(scene.g, scene.m, scene.mats, scene.cam, scene.win, times * scene.one, {
        shadow: st.shadow,
        light: scene.light,
        ink: '#1b2036',
        whole: scene.whole,
        ...more,
      });
  let since = clock(),
    slice = SLICE;
  const alive = async () => {
    if (stale()) return false;
    // The hand comes first, then the triangles it turns, then this picture.
    while (now.show && (clock() < resting || carving) && !stale()) await breathe(24);
    const t = clock();
    if (t - since < slice) return true;
    await breathe();
    since = clock();
    // A page nobody is looking at gets its timers seconds late, so there each turn of work lasts as long as the wait before it.
    slice = since - t > 250 ? since - t : SLICE;
    return !stale();
  };
  let shown = 0;
  const show = (img, more) => {
    shown = img.width;
    now.last = { scene, url: Stage.dataUrl(Stage.pngNow(img)) };
    if (now.show) now.show(now.last, more);
  };
  // Twice the canvas, or more for a small one that may be printed. A very big canvas gets one for one. Always a
  // whole number, because anything between leaves a ragged edge when the drawing is turned into pixels.
  const fine = Math.max(2, Math.ceil(960 / side)),
    most = 4.8e6,
    times =
      area * fine * fine <= most
        ? fine
        : area * 4 <= most
          ? 2
          : Math.min(1, Math.sqrt(most / area));
  // How large a picture there is time for. Painting time grows with the width of the picture, and the finest one
  // takes about 27 times as long as the quick look.
  let whole = 0;
  const fits = () => {
    const can = (times * (limit * 0.95 - (clock() - start))) / whole;
    return can >= 1 ? Math.min(times, Math.floor(can)) : Math.max(waits ? 0.5 : 0.2, can);
  };
  let size = times;
  // The page shows the figure itself until this picture is done, so it only has to hear where the figure stands now.
  const turns = hands && models.has(q.who) && latest && latest.who === q.who && latest;
  if (turns) {
    now.last = { scene, url: latest.url, spot: latest.scene.spot };
    if (now.show) now.show(now.last);
    await breathe();
    if ((await alive()) === false) return null;
  } else if (now.show || limit) {
    const t = clock(),
      img = await paint(Math.min(1, Math.sqrt(24000 / area)), { draft: true });
    whole = (clock() - t) * 27;
    if (now.show) show(img, { ready: true });
    if (!waits) await breathe(REST);
    if (stale()) return null;
    if (limit) size = fits();
  }
  if (now.show && !limit && !turns && times * side > 760) {
    const img = await paint(420 / side, { pace: alive });
    if (!img || stale()) return null;
    show(img);
    await breathe();
  }
  // Where a late picture would be lost, a machine that turns out slower still paints a smaller one in time. Both
  // the speed so far and the speed just now have to say so, because the first moments are the slowest.
  let img = null;
  for (let turns = 0; !img && turns < 3 && !stale(); turns++) {
    const began = clock();
    let late = false,
      t0 = 0,
      d0 = 0;
    const hurry = async (done) => {
      const t = clock() - began;
      if ((t - t0 > limit / 10 && done - d0 > 0.04) || t - t0 > limit * 0.3) {
        const all = Math.min(t / done, (t - t0) / (done - d0));
        if (t0 && turns < 2 && began - start + t + all * (1 - done) > limit * 1.05) {
          late = true;
          whole = (all * times) / size;
          return false;
        }
        t0 = t;
        d0 = done;
      }
      return alive();
    };
    if (size * spot.w < shown * 1.3) return now.last;
    img = await paint(size, { pace: limit ? hurry : alive });
    if (late) size = Math.min(size / 2, fits());
  }
  if (!img || stale()) return null;
  const url = Stage.dataUrl(
    limit && clock() - start > limit ? Stage.pngNow(img) : await Stage.pngSmall(img)
  );
  if (stale()) return null;
  scene.g = scene.m = scene.mats = null;
  return (latest = {
    who: q.who,
    scene,
    url,
    done: true,
    soft: img.width < 0.95 * Math.min(1, times) * spot.w,
  });
}

// ── the tool ─────────────────────────────────────────────────────────────────
const NAMES = {
  koala: 'Koala',
  quoll: 'Spotted quoll',
  quokka: 'Quokka',
  wallaby: 'Wallaby',
  cat: 'Black cat',
  cavoodle: 'Cavoodle',
  tako: 'Tako',
  ibis: 'Australian white ibis',
};
const LINES = {
  koality: 'Koality assured!',
  koalified: 'Fully koalified!',
  quokka: 'You quokka me up!',
  wallaby: 'Wallaby right there!',
  'quoll-tea': 'Quoll-tea time!',
  quollity: 'Top quollity!',
  purrfect: 'Purrfect!',
  oodles: 'Oodles of love!',
  tako: "Let's tako about it!",
  ibis: 'Ibis you were here!',
  welcome: 'Welcome aboard!',
  thanks: 'Thank you!',
};
async function token(path, ok, fallback) {
  try {
    const value = host.tokens && (await host.tokens.resolve(path));
    if (typeof value === 'string' && ok.test(value)) return value;
  } catch {
    /* A standalone tool also works without a token set. */
  }
  return fallback;
}
const HEX = /^#[\da-f]{6}$/i;
const colour = (key, fallback) => token('{color.semantic.' + key + '}', HEX, fallback);
async function draw(ctx, first) {
  const v = Object.fromEntries(ctx.model.map((i) => [i.id, i.value])),
    { num } = Page;
  const [brand, on, surface, ink, face] = await Promise.all([
    colour('primary', '#be146d'),
    colour('on-primary', '#fffdfa'),
    colour('surface', '#fff7ea'),
    colour('text', '#202435'),
    token('{font.display}', /^[\w ,'-]{2,60}$/, 'Outfit'),
  ]);
  const base = CAST[v.animal] || CAST.koala,
    st = Page.stateOf(v),
    // What an animal wears and holds has to stand out from its coat, and the marks round it from the background.
    c = Things.tones(brand, on, !!base.tako || Page.apart(brand, base.fur) < 1.5),
    ground = Page.groundOf(v.backdropStyle, { brand, on, surface, ink }),
    size = ctx.canvasSize || {},
    side = (n) => (num(n, 0) > 0 ? num(n, 800) : 800),
    words = (String(v.say || '').trim() || LINES[v.pun] || '').slice(0, 200),
    clay = v.medium === 'clay';
  if (st.accent !== 'none')
    st.tones = Things.tones(brand, on, !!ground.fill && Page.apart(brand, ground.fill) < 1.6);
  // Tako wears the brand colour. In front of the same colour that coat goes lighter, or darker for a pale brand, so the figure still stands out.
  const hid = !!base.tako && !!ground.fill && Page.apart(brand, ground.fill) < 1.6,
    coat = hid ? Page.clearOf(brand, ground.fill) : brand;
  const who = JSON.stringify([v.animal, hid, { ...st, P: 0, motion: 0 }, brand, on]),
    key = who + JSON.stringify([clay && [v.orbit, v.elevation], v.figure]);
  const q = {
    W: side(size.width),
    H: side(size.height),
    c,
    words,
    kind: v.bubble || 'speech',
    sign:
      st.prop === 'sign'
        ? String(v.signText || '')
            .trim()
            .slice(0, 120)
        : '',
    flip: st.flip,
    energy: num(v.energy, 60),
    face: face.replace(/'/g, '') + ', sans-serif',
    ground,
    tag: Page.tagOf(key + (clay ? '' : v.motion + st.loop + v.energy)),
    name: v.animal,
    who, // the figure itself, whatever side it is seen from
    figure: v.figure,
    title:
      (NAMES[v.animal] || NAMES.koala) +
      ', ' +
      st.pose.replace(/-/g, ' ') +
      (words ? ' - ' + words : ''),
  };
  const sp = base.tako ? Draw.inBrand(base, coat) : base;
  if (!clay) {
    asked++;
    job = carving = null;
    return { inputNotices: {}, drawing: Page.flat(sp, st, q) };
  }
  st.orbit = num(v.orbit, 11);
  st.elevation = Math.max(-35, Math.min(55, num(v.elevation, 8)));
  // With nobody watching, the picture has to be done inside the five seconds the first hook gets. With no page
  // around it the tool runs in isolation, where a change gets two seconds and a hook that runs over is stopped for good.
  const waits = first && !ctx.progressive,
    limit = first
      ? waits || typeof document === 'undefined'
        ? 4000
        : 0
      : typeof document === 'undefined'
        ? 1500
        : 0,
    SOFT = {
      tone: 'warning',
      text: 'This computer was busy, so the 3D picture has less detail than usual. Render again for the full detail.',
    },
    view = ctx.view || {},
    hands = view.poseView === true && !!ctx.report,
    patch = (shot) => {
      const got = hands ? models.get(who) : null;
      return {
        inputNotices: waits && shot.soft ? { medium: SOFT } : {},
        drawing: Stage.draw(q, shot, hands ? (got ? got.key : '') : undefined),
        ...(got ? { poseMesh: got.text } : {}),
      };
    };
  resting = view.turning === true ? clock() + 20000 : 0;
  if (!hands) carving = null;
  let last = null;
  const tell = ctx.report
      ? (s, more) => {
          last = s;
          ctx.report(patch(s), more);
        }
      : null,
    made = hands
      ? model(q, sp, st, () => {
          if (last) tell(last);
        })
      : null,
    // What the pixels depend on. A new backdrop behind, or a change of words that leaves the layout alone, uses the same ones.
    shot = await picture(
      JSON.stringify([key, q.W, q.H, words && [words, q.kind]]),
      q,
      sp,
      st,
      waits,
      limit,
      tell,
      hands
    );
  if (shot && made && !(models.get(who) || {}).fine) {
    tell(shot);
    await made;
  }
  return shot ? patch(shot) : null;
}
function onInit(ctx) {
  return draw(ctx, true);
}
function onInput(ctx) {
  return draw(ctx, false);
}
