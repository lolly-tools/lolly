// SPDX-License-Identifier: MPL-2.0
// Fauna Mascots: seven animals, one rig, two mediums.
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
  const S = 36; // numbers per shape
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
      fine = 0;
    /** Everything after this belongs to a new solid that keeps a crisp edge against the rest. */
    const solid = (k = 0, o = {}) => {
      group++;
      skinK = k;
      fine = o.fine ? 1 : 0;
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
      fillL = aim([0.9, 0.15, 0.5]),
      rimL = aim([0.75, 0.55, -0.75]);
    const ku = unit(Sculpt.cross([0, 1, 0], K)),
      kv = Sculpt.cross(K, ku),
      ru = aim([0.86, 0.35, -0.12]);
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
// both made from these, so they always agree. One unit is 56 px of the 800 px drawing; y runs up, z towards
// the viewer. Colours come from the animal, never from the design system: a koala stays a koala.
const CREAM = '#fff3d9',
  INK = '#202435',
  WHITE = '#fffdfa',
  PINK = '#f29389';
const CAST = {
  koala: {
    name: 'Koala',
    hat: 2.0,
    fur: '#98adbe',
    dark: '#50617a',
    shade: '#7f95a9',
    light: '#c6dae3',
    belly: CREAM,
    bellyShade: '#ead7bc',
    pad: '#f0a09a',
    line: '#50617a',
    hip: 2.75,
    rp: 2.42,
    rb: 2.5,
    rc: 1.95,
    rn: 1.35,
    spine: 2.45,
    neck: 0.55,
    up: 2.35,
    sw: 1.62,
    sh: -0.18,
    hw: 1.12,
    arm: { u: 1.62, f: 1.42, r: [0.86, 0.8, 0.7] },
    hand: 1.0,
    leg: { t: 1.15, s: 1.15, r: [1.2, 1.0, 0.72] },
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
  },
  quoll: {
    name: 'Spotted quoll',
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
    hip: 2.7,
    rp: 2.05,
    rb: 2.12,
    rc: 1.62,
    rn: 1.15,
    spine: 2.55,
    neck: 0.55,
    up: 2.3,
    sw: 1.36,
    sh: -0.12,
    hw: 0.98,
    arm: { u: 1.6, f: 1.42, r: [0.72, 0.66, 0.58] },
    hand: 0.92,
    leg: { t: 1.2, s: 1.15, r: [1.05, 0.86, 0.6] },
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
      y: 2.3,
      z: -0.35,
      r: [0.98, 1.45, 0.42],
      roll: -14,
      inner: '#ed9983',
      deep: '#c2675a',
    },
    tuft: { n: 4, x: 0, y: 2.5, z: 0.35, s: 0.85 },
    cheeks: { x: 2.55, y: -0.75, z: 0.25, s: 0.95 },
    eye: { x: 1.42, y: 0.08, r: 0.68, iris: '#5b3420' },
    brow: 0.96,
    nose: { y: -0.62, w: 0.62, h: 0.44, d: 0.42, kind: 'button', c: INK },
    mouth: { y: -1.32, w: 0.58 },
    blush: { x: 1.98, y: -0.98, c: '#f0a58f' },
    marks: (M) => [
      ...M.both('mask', '#7d3a2d', [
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
    spots: {
      c: CREAM,
      body: [
        [-1.5, 0.3, 0.2],
        [-1.72, 0.95, 0.15],
        [-1.35, 1.5, 0.17],
        [1.5, 0.3, 0.2],
        [1.72, 0.95, 0.15],
        [1.35, 1.5, 0.17],
      ],
      arm: [
        [0.3, 0.13],
        [0.62, 0.2],
      ],
      leg: [[0.45, 0.18]],
      tail: true,
      back: true,
    },
    tail: { r: [0.62, 0.78, 0.86, 0.84, 0.74, 0.5], l: 6.2, tip: 0.1, kind: 'brush' },
  },
  quokka: {
    name: 'Quokka',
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
    rp: 2.5,
    rb: 2.36,
    rc: 1.5,
    rn: 1.14,
    spine: 2.35,
    neck: 0.5,
    up: 2.3,
    sw: 1.24,
    sh: -0.1,
    hw: 1.16,
    arm: { u: 1.52, f: 1.5, r: [0.6, 0.52, 0.45] },
    hand: 0.84,
    leg: { t: 1.18, s: 1.12, r: [1.4, 0.95, 0.56] },
    foot: { l: 2.75, w: 0.62, h: 0.42 },
    a: 3.0,
    b: 2.6,
    c: 2.6,
    chinY: -2.35,
    skull: [
      [0, 0.3, 0, 2.52, 2.36, 2.36],
      [-1.2, -0.84, 0.45, 1.72, 1.46, 1.66],
      [1.2, -0.84, 0.45, 1.72, 1.46, 1.66],
      [0, -1.02, 1.6, 1.2, 1.16, 1.42],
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
    eye: { x: 1.36, y: 0.16, r: 0.66, iris: '#3b241a', big: 0.86 },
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
    tail: { r: [0.42, 0.36, 0.3, 0.25, 0.2, 0.14], l: 4.6, tip: 0.1, kind: 'thin' },
  },
  wallaby: {
    name: 'Wallaby',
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
    hip: 2.7,
    rp: 2.16,
    rb: 1.94,
    rc: 1.4,
    rn: 0.96,
    spine: 2.75,
    neck: 0.55,
    up: 1.95,
    sw: 1.14,
    sh: -0.15,
    hw: 1.08,
    arm: { u: 1.42, f: 1.36, r: [0.58, 0.48, 0.42] },
    hand: 0.8,
    leg: { t: 1.5, s: 1.4, r: [1.36, 0.9, 0.5] },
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
    eye: { x: 1.2, y: 0.36, r: 0.6, iris: '#3d2620', big: 0.84 },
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
  },
  cat: {
    name: 'Black cat',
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
    hip: 2.85,
    rp: 1.78,
    rb: 1.76,
    rc: 1.42,
    rn: 1.0,
    spine: 2.75,
    neck: 0.55,
    up: 2.2,
    sw: 1.16,
    sh: -0.1,
    hw: 0.88,
    arm: { u: 1.62, f: 1.5, r: [0.6, 0.54, 0.5] },
    hand: 0.84,
    leg: { t: 1.4, s: 1.3, r: [0.98, 0.72, 0.52] },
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
    tail: { r: [0.46, 0.44, 0.43, 0.42, 0.42, 0.4], l: 7.2, tip: 0.4, kind: 'cat' },
  },
  cavoodle: {
    name: 'Cavoodle',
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
    hip: 2.75,
    rp: 1.98,
    rb: 1.95,
    rc: 1.72,
    rn: 1.25,
    spine: 2.45,
    neck: 0.55,
    up: 2.35,
    sw: 1.38,
    sh: -0.12,
    hw: 0.98,
    arm: { u: 1.5, f: 1.35, r: [0.8, 0.76, 0.78] },
    hand: 0.94,
    leg: { t: 1.2, s: 1.15, r: [1.06, 0.92, 0.84] },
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
      [0, -1.05, 1.6, 1.48, 1.2, 1.3],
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
  },
  tako: {
    name: 'Tako',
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
    hip: 1.95,
    rp: 1.95,
    rb: 1.75,
    rc: 1.62,
    rn: 1.4,
    spine: 2.1,
    neck: 0.5,
    up: 2.55,
    sw: 1.42,
    sh: -0.05,
    hw: 0.9,
    arm: { u: 1.75, f: 1.6, r: [0.74, 0.6, 0.46] },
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
  const RAD = Math.PI / 180;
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
    rest: {
      to: [0.2, -0.84, 0.4],
      pole: [1, -0.1, -0.5],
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
    wave: {
      to: [0.72, 0.52, 0.4],
      pole: [0.8, -1, -0.1],
      up: [0.28, 1, 0.05],
      palm: [0, 0.05, 1],
      hand: 'open',
    },
    high: {
      to: [0.62, 0.74, 0.22],
      pole: [1, -0.5, -0.2],
      up: [0.3, 1, 0.05],
      palm: [0, 0, 1],
      hand: 'open',
    },
    cheer: {
      to: [0.66, 0.7, 0.25],
      pole: [1, -0.5, -0.2],
      up: [0.2, 1, 0],
      palm: [0, 0, 1],
      hand: 'fist',
    },
    out: {
      to: [0.88, 0.06, 0.34],
      pole: [0.2, -1, -0.3],
      up: [0.92, 0.42, 0.2],
      palm: [-0.1, 0.35, 1],
      hand: 'open',
    },
    fling: {
      to: [0.9, 0.28, 0.1],
      pole: [0.2, -1, -0.3],
      up: [0.85, 0.7, 0],
      palm: [-0.1, 0.1, 1],
      hand: 'open',
    },
    shrug: {
      to: [0.74, -0.12, 0.5],
      pole: [0.7, -1, -0.2],
      up: [0.95, 0.4, 0.25],
      palm: [-0.15, 0.85, 0.6],
      hand: 'open',
    },
    offer: {
      to: [0.78, -0.08, 0.52],
      pole: [0.4, -1, -0.2],
      up: [0.85, 0.15, 0.5],
      palm: [-0.1, 1, 0.45],
      hand: 'open',
    },
    point: {
      to: [0.86, 0.14, 0.42],
      pole: [0.3, -1, -0.2],
      up: [0.94, 0.24, 0.25],
      palm: [0, -0.5, 1],
      hand: 'point',
    },
    'point-up': {
      to: [0.74, 0.52, 0.36],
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
      to: [0.84, -0.06, 0.46],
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
      pole: [1, 0.3, -0.7],
      up: [-0.8, -0.5, 0.45],
      palm: [-0.7, 0.3, -0.6],
      hand: 'paw',
    },
    chin: {
      at: 'chin',
      pole: [0.9, -1, 0.1],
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
      pole: [1, 0.1, 0.4],
      up: [-0.92, 0.35, -0.1],
      palm: [0, -0.2, -1],
      hand: 'paw',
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
      pole: [1, -0.3, 0.1],
      up: [-1, 0.16, -0.12],
      palm: [0, 0, -1],
      hand: 'paw',
    },
    guard: {
      to: [0.26, 0.16, 0.86],
      pole: [0.8, -1, 0],
      up: [-0.1, 1, 0.1],
      palm: [-0.4, 0, -1],
      hand: 'fist',
    },
    punch: {
      to: [0.62, 0.22, 0.72],
      pole: [0.8, -0.6, 0],
      up: [0.4, 0.3, 1],
      palm: [0, 1, 0],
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
      to: [0.62, -0.72, 0.2],
      pole: [1, 0.2, -0.6],
      up: [0.8, -0.5, 0.4],
      palm: [0, -1, 0],
      hand: 'paw',
    },
    lap: {
      to: [0.16, -0.6, 0.7],
      pole: [1, -0.1, -0.4],
      up: [-0.5, -0.45, 0.8],
      palm: [0, -1, 0.1],
      hand: 'paw',
    },
    knees: {
      to: [0.42, -0.62, 0.62],
      pole: [1, 0, -0.4],
      up: [0.1, -0.6, 0.8],
      palm: [0, -1, 0.1],
      hand: 'paw',
    },
    floor: {
      to: [0.25, -0.62, 0.72],
      pole: [1, 0.4, -0.5],
      up: [0.05, -0.1, 1],
      palm: [0, -1, 0],
      hand: 'paw',
    },
    cape: {
      to: [0.74, 0.62, 0.28],
      pole: [1, -0.6, -0.1],
      up: [0.42, 1, 0.1],
      palm: [0, 0, 1],
      hand: 'fist',
    },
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
      to: [0.92, 0.62, 0.66],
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
    back: {
      to: [0.5, -0.5, -0.6],
      pole: [1, 0, -0.3],
      up: [0.2, -0.6, -1],
      palm: [0, 1, 0],
      hand: 'paw',
    },
    zen: {
      to: [0.62, -0.5, 0.52],
      pole: [1, -0.1, -0.3],
      up: [0.45, 0.25, 0.8],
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
    'rest',
    'loose',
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
    if (TWO[prop]) return { arms: [TWO[prop][0], TWO[prop][0]], holds: 2 };
    if (!ONE[prop])
      return {
        arms: a.map((n) => (n === 'hold' ? 'loose' : n === 'selfie' ? 'wave' : n)),
        holds: -1,
      };
    if (ready >= 0) return { arms: a, holds: ready };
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
  const POSE = {
    idle: {
      a: ['loose', 'rest'],
      face: 'friendly',
      hips: [0.24, 0],
      pel: [-4, 0, 0],
      spine: [6.5, 0, 0],
      head: [2, 0, 5],
      f: [
        { x: 0.24, toe: 30, z: 0.1 },
        { x: 0.08, toe: 12 },
      ],
    },
    waving: {
      a: ['hip', 'wave'],
      face: 'happy',
      hips: [-0.28, 0],
      pel: [4, 0, 0],
      spine: [-9, 0, 0],
      head: [4, -2, 7],
      f: [
        { x: 0.1, toe: 14 },
        { x: 0.32, toe: 30, z: 0.12 },
      ],
      tail: 'happy',
    },
    'thumbs-up': {
      a: ['hip', 'thumb'],
      face: 'wink',
      hips: [-0.3, 0],
      pel: [5, 8, 0],
      spine: [-8, 6, -4],
      head: [8, -2, 8],
      f: [
        { x: 0.08, toe: 12 },
        { x: 0.36, toe: 32, z: 0.15 },
      ],
      tail: 'happy',
    },
    welcoming: {
      a: ['out', 'out'],
      face: 'happy',
      spine: [0, 0, -8],
      head: [0, -5, 4],
      f: [
        { x: 0.24, toe: 26 },
        { x: 0.24, toe: 26 },
      ],
      tail: 'happy',
    },
    pointing: {
      a: ['hip', 'point'],
      face: 'happy',
      hips: [-0.32, 0],
      pel: [4, 12, 0],
      spine: [-10, 10, 0],
      head: [20, 0, 5],
      look: 'right',
      f: [
        { x: 0.05, toe: 8 },
        { x: 0.42, toe: 40, z: 0.2 },
      ],
    },
    cheering: {
      a: ['cheer', 'cheer'],
      face: 'joyful',
      spine: [0, 0, -10],
      head: [0, -12, -5],
      up: 0.05,
      f: [
        { x: 0.36, toe: 34 },
        { x: 0.36, toe: 34 },
      ],
      tail: 'happy',
    },
    thinking: {
      a: ['fold', 'chin'],
      face: 'curious',
      hips: [0.18, 0],
      pel: [-3, 0, 0],
      spine: [5, 0, 2],
      head: [-8, -4, 9],
      look: 'up',
      f: [
        { x: 0.2, toe: 24 },
        { x: 0.05, toe: 12 },
      ],
    },
    shrugging: {
      a: ['shrug', 'shrug'],
      face: 'sceptical',
      spine: [0, 0, 3],
      head: [0, 2, 10],
      up: 0.02,
      raise: 0.28,
      f: [
        { x: 0.16, toe: 28 },
        { x: 0.16, toe: 28 },
      ],
    },
    proud: {
      a: ['hip', 'hip'],
      face: 'proud',
      spine: [0, 0, -14],
      head: [10, -12, 4],
      f: [
        { x: 0.34, toe: 32 },
        { x: 0.34, toe: 32 },
      ],
      tail: 'happy',
    },
    bowing: {
      a: ['back', 'chest'],
      face: 'friendly',
      yaw: 24,
      pel: [0, 0, 22],
      spine: [0, 0, 26],
      head: [12, 22, 6],
      f: [
        { x: 0.06, toe: 10 },
        { x: 0.1, toe: 14 },
      ],
      look: 'down',
    },
    listening: {
      a: ['hip', 'ear'],
      face: 'attentive',
      hips: [0.22, 0],
      pel: [-4, 0, 0],
      spine: [-12, -6, 6],
      head: [-20, 0, 13],
      look: 'right',
      f: [
        { x: 0.3, toe: 26 },
        { x: 0.04, toe: 10 },
      ],
    },
    seated: {
      sit: 1,
      a: ['lap', 'lap'],
      face: 'friendly',
      spine: [0, 0, -4],
      head: [0, 0, -4],
      f: SIT,
    },
    jumping: {
      a: ['out', 'high'],
      face: 'laughing',
      air: 1.5,
      pel: [6, 0, 4],
      spine: [-10, 6, -10],
      head: [4, -8, 8],
      f: [
        { x: 0.42, y: 0.32, z: -0.62, tip: -52, toe: 22 },
        { x: 0.62, y: 0.42, z: 0.3, tip: 34, toe: 34, knee: [0.8, 1, 0.8] },
      ],
      tail: 'fly',
      ears: 'fly',
    },
    celebrating: {
      a: ['high', 'high'],
      face: 'starstruck',
      hips: [0.25, 0],
      pel: [-7, 0, 0],
      spine: [12, 0, -12],
      head: [-4, -10, -9],
      f: [
        { x: 0.3, y: 0.42, z: 0.1, tip: 14, toe: 32, knee: [0.9, 0.8, 0.8] },
        { x: -0.04, toe: 14 },
      ],
      tail: 'happy',
      ears: 'fly',
    },
    reading: {
      a: ['sides', 'sides'],
      face: 'focused',
      prop: 'book',
      hips: [0.16, 0],
      pel: [-3, 0, 0],
      spine: [5, 0, 4],
      head: [0, 9, -5],
      look: 'down',
      f: [
        { x: 0.26, toe: 28, z: 0.08 },
        { x: 0.06, toe: 12 },
      ],
    },
    laptop: {
      sit: 1,
      a: ['type', 'type'],
      face: 'focused',
      prop: 'laptop',
      spine: [0, 0, 8],
      head: [0, 10, 3],
      look: 'down',
      f: SIT,
    },
    tea: {
      a: ['hold', 'hip'],
      face: 'happy',
      prop: 'tea',
      hips: [0.2, 0],
      pel: [-4, 0, 0],
      spine: [8, -6, 0],
      head: [-8, 2, -7],
      f: [
        { x: 0.32, toe: 28, z: 0.12 },
        { x: 0.05, toe: 12 },
      ],
      tail: 'happy',
    },
    phone: {
      a: ['hold', 'cheek'],
      face: 'surprised',
      prop: 'phone',
      spine: [4, -10, 4],
      head: [-12, 6, -5],
      look: 'left',
      f: [
        { x: 0.2, toe: 24 },
        { x: 0.12, toe: 16 },
      ],
    },
    // Poses with the whole body in them.
    running: {
      a: ['swing-b', 'stride'],
      face: 'happy',
      yaw: 58,
      air: 0.45,
      pel: [0, 0, 12],
      spine: [0, 0, 14],
      head: [28, 0, 4],
      look: 'right',
      f: [
        { x: 0.02, y: 0.4, z: 1.05, tip: 28, toe: 0, knee: [0.1, 0.9, 1] },
        { x: -0.1, y: 0.34, z: -1.5, tip: -62, toe: 0 },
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
      a: ['hip', 'high'],
      face: 'joyful',
      hips: [0.46, 0],
      pel: [-12, 0, 0],
      spine: [20, 0, -4],
      head: [-8, -4, -13],
      f: [
        { x: 0.62, y: 0.18, tip: -28, toe: 36 },
        { x: -0.1, toe: 10 },
      ],
      tail: 'happy',
      ears: 'fly',
    },
    presenting: {
      a: ['hip', 'offer'],
      face: 'happy',
      hips: [-0.3, 0],
      pel: [4, 8, 0],
      spine: [-7, 8, 0],
      head: [10, 0, 7],
      f: [
        { x: 0.06, toe: 10 },
        { x: 0.36, toe: 34, z: 0.15 },
      ],
    },
    'high-five': {
      a: ['hip', 'five'],
      face: 'joyful',
      hips: [-0.2, 0],
      pel: [3, 14, 2],
      spine: [-12, 14, 4],
      head: [18, -4, 6],
      look: 'right',
      f: [
        { x: 0.05, z: -0.3, toe: 12 },
        { x: 0.3, z: 0.35, toe: 28 },
      ],
      tail: 'happy',
    },
    'arms-folded': {
      a: ['fold', 'fold'],
      face: 'unimpressed',
      hips: [0.22, 0],
      pel: [-4, 0, 0],
      spine: [6, 0, -5],
      head: [-10, 2, -5],
      f: [
        { x: 0.34, toe: 32, z: 0.1 },
        { x: 0.04, toe: 14 },
      ],
    },
    facepalm: {
      a: ['hip', 'brow'],
      face: 'embarrassed',
      spine: [-4, 0, 10],
      head: [-4, 16, 7],
      look: 'down',
      f: [
        { x: 0.12, toe: 14 },
        { x: 0.12, toe: 14 },
      ],
      tail: 'low',
      ears: 'back',
    },
    grateful: {
      a: ['heart', 'heart'],
      face: 'content',
      spine: [0, 0, 4],
      head: [0, 6, 10],
      f: [
        { x: 0.06, toe: 8 },
        { x: 0.06, toe: 8 },
      ],
      tail: 'happy',
    },
    giggling: {
      a: ['rest', 'mouth'],
      face: 'content',
      hips: [0.15, 0],
      pel: [-3, 0, 0],
      spine: [6, 0, 8],
      head: [-4, 6, -9],
      up: 0,
      raise: 0.2,
      f: [
        { x: 0.04, toe: -6 },
        { x: 0.04, toe: -6 },
      ],
    },
    sneaking: {
      a: ['guard', 'guard'],
      face: 'cheeky',
      yaw: 32,
      crouch: 0.86,
      pel: [0, 0, 14],
      spine: [0, 0, 20],
      head: [8, 2, 6],
      look: 'right',
      f: [
        { x: 0.24, y: 0.1, z: -0.14, tip: -14, toe: 12 },
        { x: 0.05, y: 0.12, z: 0.72, tip: -14, toe: 6, knee: [0.2, 1, 0.8] },
      ],
      tail: 'low',
      ears: 'back',
    },
    superhero: {
      a: ['hip', 'cape'],
      face: 'determined',
      wear: 'cape',
      spine: [-8, 8, -10],
      hips: [-0.2, 0],
      pel: [5, 0, 0],
      head: [12, -14, 6],
      look: 'right',
      f: [
        { x: 0.3, toe: 30 },
        { x: 0.42, toe: 38 },
      ],
      ears: 'fly',
    },
    boxing: {
      a: ['guard', 'punch'],
      face: 'determined',
      yaw: 14,
      crouch: 0.94,
      pel: [0, 10, 6],
      spine: [-6, 14, 8],
      head: [6, 5, 5],
      f: [
        { x: 0.3, z: -0.4, toe: 40 },
        { x: 0.2, z: 0.42, toe: 18 },
      ],
    },
    selfie: {
      a: ['selfie', 'fist'],
      face: 'happy',
      prop: 'phone',
      hips: [0.22, 0],
      pel: [-5, 0, 0],
      spine: [-6, -10, -3],
      head: [-10, -4, 12],
      look: 'left',
      f: [
        { x: 0.28, toe: 28, z: 0.1 },
        { x: 0.02, toe: 6 },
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
        { x: -0.02, y: 0.02, z: 0.98, toe: -78, tip: 6, knee: [1, 0.12, 0.3] },
        { x: 0.1, y: 0.0, z: 0.66, toe: -78, tip: 6, knee: [1, 0.12, 0.3] },
      ],
    },
    relaxing: {
      sit: 1,
      a: ['prop', 'lap'],
      face: 'content',
      pel: [-6, 10, -14],
      spine: [-8, 4, -8],
      head: [8, -4, 9],
      f: [
        { x: 0.78, y: 0.06, z: 0.9, toe: 22, tip: 72, knee: [0.8, 0.8, 0.3] },
        { x: 0.72, y: 0.02, z: 0.5, toe: 34, tip: 0, knee: [0.9, 1, 0.1] },
      ],
    },
    sleeping: {
      sit: 1,
      a: ['lap', 'lap'],
      face: 'asleep',
      accent: 'zzz',
      pel: [-3, 0, -4],
      spine: [-10, 0, 14],
      head: [6, 16, 18],
      f: SIT,
      tail: 'low',
      ears: 'back',
    },
    sad: {
      a: ['loose', 'loose'],
      face: 'sad',
      spine: [0, 0, 13],
      head: [-6, 18, 5],
      look: 'down',
      drop: 0.35,
      f: [
        { x: 0.02, toe: -8 },
        { x: 0.02, toe: -8 },
      ],
      tail: 'low',
      ears: 'back',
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
    const P = st.P,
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
      p2 = add(p1, dir(turned, 0, 1, 0), sp.spine * 0.5);
    J.chest = [...turned.slice(0, 9), ...p2];
    J.back = [p0, p1, p2];
    J.sway = sway;
    const nape = at(J.chest, 0, sp.neck + (P.raise ? -P.raise : 0), 0.12),
      h = P.head || [0, 0, 0],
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
      keep(h[0], st.headTurn || 0, 26),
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
          : frame(J.chest, 0, up - sp.rc * 0.62, sp.rc + out, 0, 0, nod);
    }

    // Named places a hand can go.
    const place = (name, d) => {
      const H = J.head,
        C = J.chest,
        hand = sp.hand;
      if (name === 'hip')
        return at(J.pelvis, d * (sp.rp * 0.93 + 0.12), sp.rp * 0.32, sp.rp * 0.34);
      if (name === 'chin')
        return at(H, d * 0.72, sp.chinY - 0.12 * hand, sp.c * 0.72 + 0.42 * hand);
      if (name === 'cheek') return at(H, d * sp.a * 0.86, sp.chinY * 0.52, sp.c * 0.72);
      if (name === 'brow') return at(H, d * 0.75, sp.eye.y + 0.55, sp.c + 0.42 * hand);
      if (name === 'ear')
        return sp.ears.kind === 'drop'
          ? at(H, d * (sp.a + 1.05), -0.35, 0.75)
          : at(H, d * (sp.a + 0.62), sp.ears.kind === 'round' ? 0.1 : 0.55, 0.1);
      if (name === 'mouth')
        return at(H, d * 0.3, sp.mouth.y - 0.1, sp.c * 1.12 + 0.55 * hand + 0.64);
      if (name === 'chest') return at(C, d * 0.2, -0.75, sp.rc + 0.22);
      if (name === 'heart') return at(C, d * 0.34, -0.62, sp.rc + 0.3);
      if (name === 'fold')
        return at(C, -d * 0.55, -0.85 - (d > 0 ? 0.32 : 0), sp.rc + (d > 0 ? 0.5 : 0.24));
      if (name === 'horn')
        return at(H, d * (sp.a * 0.62 + 0.25), sp.mouth.y - 0.75, sp.c * 0.92 + 0.5);
      if (name === 'edge') return at(J.both, d * J.span, J.P.sit ? 0.1 : -0.1, -0.2);
      if (name === 'keys') return at(J.both, d * 0.95, 0.35, -0.15);
      return at(C, d, 0, 1);
    };
    const names = st.arms;
    J.arms = [-1, 1].map((d, i) => {
      const A = ARM[names[i]] || ARM.rest,
        shoulder = at(J.chest, d * sp.sw, sp.sh + (P.raise || 0), 0.05),
        L = sp.arm.u + sp.arm.f,
        size = sp.hand,
        local = (v) => dir(J.chest, v[0] * d, v[1], v[2]);
      let up = unit(local(A.up)),
        palm = local(A.palm);
      const turnBy = i ? st.farAngle : st.nearAngle;
      // Ears that hang are in the way of a raised hand, so it goes out round them.
      const wide = sp.ears.kind === 'drop' && !A.at && A.to[1] > -0.1 && A.to[0] > 0.55 ? 1.2 : 1;
      let to = A.at
        ? add(place(A.at, d), up, -size * 0.72)
        : add(shoulder, local(wide > 1 ? [A.to[0] * wide, A.to[1], A.to[2] + 0.22] : A.to), L);
      let pole = local(A.pole);
      if (turnBy) {
        to = spin(to, shoulder, turnBy);
        up = spin(up, [0, 0, 0], turnBy);
        palm = spin(palm, [0, 0, 0], turnBy);
        pole = spin(pole, [0, 0, 0], turnBy);
      }
      // A big head is a long way round: let the arm stretch a little to get to the face.
      const far = add(to, shoulder, -1),
        give =
          wide > 1
            ? 1.16
            : ['brow', 'mouth', 'cheek', 'chin', 'ear', 'horn'].includes(A.at)
              ? Math.max(
                  1,
                  Math.min(1.5, hyp(far[0], far[1], far[2]) / ((sp.arm.u + sp.arm.f) * 0.94))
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
      const h = aim(r.end, up, palm);
      return {
        d,
        shoulder,
        elbow: r.joint,
        wrist: r.end,
        hand: h,
        kind: A.hand,
        name: names[i],
        turned: turnBy,
      };
    });
    J.legs = [-1, 1].map((d, i) => {
      const F = foot[i],
        hip = at(
          J.pelvis,
          d * (sit ? Math.max(sp.hw, sp.rp * 0.62) : sp.hw),
          sit ? -sp.rp * 0.4 : -sp.rp * 0.36,
          sit ? 0.25 : 0.1
        ),
        base = at(root, sway[0] * (sit ? 1 : 0.15) + d * sp.hw, 0, sway[2]),
        ankle = sp.foot.h * 0.95;
      let end = add(
        [base[0], ankle + (P.air || 0) + (F.y || 0) * leg, base[2]],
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
    J.root = root;
    if (st.holds === 0 || st.holds === 1) {
      // What a hand holds stands up in the picture, leaning away from the body a little.
      const a = J.arms[st.holds],
        c = at(a.hand, 0, 0.46 * sp.hand, 0.3 * sp.hand),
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
    if (sp.tako) J.skirt = skirt(J, sp);
    // With an arm out or up on that side the tail sweeps out below it, so the tip never meets the arm.
    const side = ARM[P.a[1]],
      under =
        ['rest', 'happy', undefined].includes(P.tail) &&
        (side?.to
          ? side.to[0] >= 0.3 && side.to[1] >= -0.25
          : ['ear', 'horn', 'brow', 'mouth', 'cheek'].includes(side?.at));
    J.tail = sp.tail
      ? tail(J, sp, under && TAIL[sp.tail.kind].under ? 'under' : P.tail || 'rest', st.tail)
      : null;
    return J;
  }
  /** Six resting arms round the base: out along the ground, then a curl. In the air they trail. */
  function skirt(J, sp) {
    const air = !!J.P.air,
      out = [];
    for (const [i, a] of [180, 122, -122, 74, -74, 26, -26].entries()) {
      const s = Math.sin(a * RAD),
        c = Math.cos(a * RAD),
        put = (q, y) =>
          at(J.root, J.sway[0] * 0.5 + s * q, Math.max(0.3, y), J.sway[2] + c * q * 0.92),
        hip = at(J.pelvis, s * 0.85, -0.45, c * 0.85),
        front = Math.abs(a) < 40 ? 0.86 : 1,
        lift = J.P.air || 0;
      if (air && lift < 1) {
        // A run: every other arm reaches out ahead along the ground, and the ones between kick back and flick up.
        const on = i % 2 ? 1 : -1,
          go = (q, y, z) =>
            at(J.root, J.sway[0] * 0.5 + s * q, y, J.sway[2] + c * q * 0.5 + on * z);
        out.push({
          a,
          p:
            on > 0
              ? [
                  [...hip, 0.98],
                  [...go(1.35, 1.5, 0.75), 0.82],
                  [...go(1.6, 0.9, 1.7), 0.62],
                  [...go(1.65, 0.42, 2.6), 0.44],
                  [...go(1.6, 0.36, 3.4), 0.3],
                  [...go(1.5, 0.82, 3.85), 0.17],
                ]
              : [
                  [...hip, 0.98],
                  [...go(1.35, 1.35, 0.7), 0.82],
                  [...go(1.6, 0.85, 1.7), 0.62],
                  [...go(1.65, 0.85, 2.7), 0.44],
                  [...go(1.6, 1.5, 3.4), 0.3],
                  [...go(1.5, 2.1, 3.0), 0.17],
                ],
        });
      } else if (air) {
        // A leap: they stream out behind. A jump on the spot: they fly out all round.
        const k = i % 2 ? 0.3 : -0.12,
          back = J.P.yaw ? 1 : 0,
          wide = back ? 0.62 : 1 + 0.42 * Math.abs(s),
          go = (q, y, z) =>
            at(
              J.root,
              J.sway[0] * 0.5 + s * q * wide,
              Math.max(0.3, lift + y + k),
              J.sway[2] + c * q * 0.92 * wide - back * z
            );
        out.push({
          a,
          p: [
            [...hip, 0.98],
            [...go(1.7, 0.95, 0.7), 0.84],
            [...go(2.2, 0.25, 1.75), 0.6],
            [...go(2.4, -0.2, 2.8), 0.43],
            [...go(2.85, -0.4 + back * 0.15, 3.7), 0.27],
            [...go(3.3, 0.1 + back * 0.45, 4.2), 0.16],
          ],
        });
      } else
        out.push({
          a,
          p: [
            [...hip, 1.02],
            [...put(1.75 * front, 1.0), 0.95],
            [...put(2.65 * front, 0.52), 0.66],
            [...put(3.4 * front, 0.42), 0.5],
            [...put(3.75 * front, 0.95), 0.36],
            [...put(3.35 * front, 1.3), 0.24],
            [...put(3.12 * front, 1.06), 0.16],
          ],
        });
    }
    return out;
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
        [70, -8],
        [80, 8],
        [88, 40],
        [95, 85],
        [100, 135],
        [100, 185],
      ],
      happy: [
        [74, 10],
        [80, 30],
        [86, 62],
        [92, 100],
        [98, 150],
        [100, 205],
      ],
      low: [
        [62, -26],
        [72, -6],
        [82, 10],
        [92, 34],
        [100, 70],
        [108, 110],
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
        [80, -18],
        [86, 2],
        [90, 34],
        [92, 74],
        [90, 82],
        [88, 34],
      ],
      happy: [
        [80, -14],
        [86, 6],
        [90, 40],
        [90, 80],
        [90, 66],
        [88, 8],
      ],
      low: [
        [64, -30],
        [78, -8],
        [90, 14],
        [100, 48],
        [108, 92],
        [112, 140],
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
        [34, -28],
        [42, -18],
        [50, -6],
        [58, 12],
        [68, 40],
        [78, 78],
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
        [44, -14],
        [52, -4],
        [60, 10],
        [68, 28],
        [76, 46],
        [84, 60],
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
      show = J.st.swing || 0;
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
        up = (mixed(1) - swing * Math.min(1, t * 2.4)) * RAD;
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
  return { ARM, POSE, TWO, ONE, grab, solve, reach, spin, add, mid, dot, STAND, TAIL };
})();

// ── the shapes ───────────────────────────────────────────────────────────────
// Joints in, solid shapes out: E is an ellipsoid in a frame, T a tube along a smooth curve of
// [x, y, z, radius]. `m` names the colour. Both the drawing and the sculpture read this one list.
const Figure = (() => {
  const { frame, at, dir } = Sculpt,
    { add, mid } = Rig;
  const E = (f, r, m = 'fur', o = {}) => ({ t: 'E', f, r, m, ...o }),
    T = (p, m = 'fur', o = {}) => ({ t: 'T', p, m, ...o });
  const on = (f, pts) => pts.map(([x, y, z, r]) => [...at(f, x, y, z), r]);

  /** A hand in its own frame: y runs out along the fingers, z is the way the palm faces. */
  function hand(sp, a, prop) {
    if (sp.tako) return curl(sp, a, prop);
    const s = sp.hand,
      f = a.hand,
      t = -a.d,
      m = sp.paw ? 'paw' : 'fur',
      p = [],
      kind = a.kind === 'grip' && !prop ? 'fist' : a.kind;
    const q = (pts) =>
      on(
        f,
        pts.map(([x, y, z, r]) => [x * s, y * s, z * s, r * s])
      );
    if (kind === 'open') {
      p.push(E(frame(f, 0, 0.46 * s, 0), [0.52 * s, 0.52 * s, 0.3 * s], m, { k: 0.2 }));
      for (const [x, y, e] of [
        [-0.3, 1.18, -0.16],
        [0.02, 1.32, 0.02],
        [0.33, 1.16, 0.19],
      ])
        p.push(
          T(
            q([
              [x * 0.8, 0.6, 0, 0.23],
              [x + e * 0.4, 0.92, 0, 0.2],
              [x + e, y, 0.03, 0.185],
            ]),
            m,
            { k: 0.06 }
          )
        );
      p.push(
        T(
          q([
            [t * 0.28, 0.3, 0.04, 0.22],
            [t * 0.6, 0.5, 0.07, 0.19],
            [t * 0.8, 0.74, 0.1, 0.17],
          ]),
          m,
          { k: 0.1 }
        )
      );
    } else if (kind === 'paw') {
      p.push(E(frame(f, 0, 0.42 * s, 0), [0.5 * s, 0.58 * s, 0.42 * s], m, { k: 0.2 }));
      for (const x of [-0.29, 0, 0.29])
        p.push(
          E(
            frame(f, x * s, (0.84 - Math.abs(x) * 0.28) * s, 0.02 * s),
            [0.2 * s, 0.24 * s, 0.27 * s],
            m,
            { k: 0.05 }
          )
        );
    } else {
      p.push(E(frame(f, 0, 0.44 * s, 0), [0.5 * s, 0.52 * s, 0.46 * s], m, { k: 0.18 }));
      if (kind === 'thumb')
        p.push(
          T(
            q([
              [t * 0.12, 0.55, 0.1, 0.24],
              [t * 0.2, 0.95, 0.08, 0.22],
              [t * 0.14, 1.34, 0.06, 0.2],
            ]),
            m,
            { k: 0.08 }
          )
        );
      else if (kind === 'point')
        p.push(
          T(
            q([
              [0, 0.6, 0.02, 0.22],
              [0, 1.05, 0.02, 0.19],
              [0, 1.46, 0.02, 0.165],
            ]),
            m,
            { k: 0.08 }
          )
        );
      if (kind !== 'thumb')
        p.push(
          T(
            q([
              [t * 0.42, 0.3, 0.28, 0.19],
              [t * 0.2, 0.44, 0.44, 0.18],
              [t * -0.08, 0.5, 0.46, 0.16],
            ]),
            m,
            { k: 0.05 }
          )
        );
    }
    return p;
  }
  /** Tako's working arms end in a tip that curls to suit. */
  function curl(sp, a, prop) {
    const s = sp.hand,
      f = a.hand,
      t = -a.d,
      kind = a.kind === 'grip' && !prop ? 'fist' : a.kind,
      R = sp.arm.r[2];
    const path = {
      open: [
        [0, 0, 0, R],
        [t * -0.06, 0.6, 0, 0.4],
        [t * -0.34, 1.1, 0.02, 0.32],
        [t * -0.86, 1.22, 0.05, 0.25],
        [t * -1.05, 0.86, 0.08, 0.18],
        [t * -0.82, 0.72, 0.1, 0.13],
      ],
      point: [
        [0, 0, 0, R],
        [0, 0.6, 0, 0.36],
        [0, 1.2, 0, 0.27],
        [t * -0.06, 1.7, 0, 0.17],
      ],
      thumb: [
        [0, -0.1, 0, R],
        [t * 0.12, 0.5, 0.1, 0.42],
        [t * 0.05, 1.0, 0.1, 0.31],
        [t * -0.08, 1.5, 0.08, 0.2],
      ],
      paw: [
        [0, 0, 0, R],
        [t * 0.05, 0.5, 0.05, 0.38],
        [t * 0.34, 0.92, 0.12, 0.3],
        [t * 0.72, 0.8, 0.18, 0.22],
        [t * 0.68, 0.5, 0.2, 0.15],
      ],
    }[
      kind === 'open' || kind === 'point' || kind === 'thumb'
        ? kind
        : kind === 'paw'
          ? 'paw'
          : 'fist'
    ] || [
      [0, 0, 0, R],
      [t * -0.16, 0.5, 0.1, 0.42],
      [t * 0.12, 0.95, 0.3, 0.34],
      [t * 0.52, 0.66, 0.42, 0.27],
      [t * 0.34, 0.28, 0.44, 0.2],
    ];
    return [
      T(
        on(
          f,
          path.map(([x, y, z, r]) => [x * s, y * s, z * s, r])
        ),
        'arm',
        { k: 0.1 }
      ),
    ];
  }
  /** The end of a shin, short of the ankle by enough to stay inside the foot. */
  const shin = (sp, g) => {
    const v = Rig.add(g.knee, g.ankle, -1),
      l = Math.hypot(...v) || 1,
      k = Math.min(l * 0.6, Math.max(0, sp.leg.r[2] - sp.foot.h * 0.72));
    return Rig.add(g.ankle, v, k / l);
  };
  /** A foot: x across, y up from the sole, z towards the toes. */
  function foot(sp, g) {
    const { l, w, h } = sp.foot,
      f = g.foot,
      m = sp.paw ? 'paw' : 'fur',
      p = [E(frame(f, 0, 0.02, l * 0.17), [w * 0.92, h * 0.96, l * 0.5], m, { k: 0.28 })];
    for (const j of [-1, 0, 1])
      p.push(
        E(
          frame(f, j * w * 0.52, -h * 0.1, l * (0.56 - Math.abs(j) * 0.05)),
          [w * 0.4, h * 0.78, w * 0.46],
          m,
          { k: 0.06 }
        )
      );
    return p;
  }
  /** Where an ear is and how it is turned, for the mood it is in. */
  function earFrame(sp, J, d) {
    const e = sp.ears,
      mood = J.P.ears,
      back = mood === 'back' ? (e.kind === 'long' ? 46 : 26) : mood === 'fly' ? -6 : 0;
    return frame(
      J.head,
      d * (e.x + (e.kind === 'point' && back ? 0.25 : 0)),
      e.y - (back > 0 ? 0.3 : 0),
      e.z,
      d * (e.roll - back),
      d * (e.kind === 'round' ? 14 : 20),
      back > 0 ? -14 : 0
    );
  }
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
    const fly = J.P.ears === 'fly' ? 1 : 0,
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

  function build(J, prop) {
    const { sp } = J,
      out = { arms: [], legs: [], ears: [] };
    const [p0, p1, p2] = J.back,
      collar = at(J.chest, 0, sp.neck * 0.9, 0.05);
    out.torso = [
      T(
        [
          [...p0, sp.rp],
          [...p1, sp.rb],
          [...p2, sp.rc],
          [...collar, sp.rn],
        ],
        'body',
        { k: 0, curl: sp.curl }
      ),
    ];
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
      hand: hand(sp, a, prop),
    }));
    if (J.skirt)
      out.skirt = J.skirt.map((q) => ({
        a: q.a,
        p: T(q.p, 'skirt', { k: 0.42, k1: 0.05, root: 1 }),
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
    if (sp.tuft && !J.st.hat) {
      const { n, x, y, z, s } = sp.tuft;
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
        out.locks.push(
          lock(
            J.head,
            x + u * 0.62 * s,
            y - Math.abs(u) * 0.16,
            z,
            (u * 0.44 + 0.36) * s,
            (0.62 - Math.abs(u) * 0.12 + (i % 2) * 0.12) * s,
            0.12,
            0.3 * s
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
    out.ears = sp.ears.kind === 'none' ? [] : [-1, 1].map((d) => ({ d, ...ear(sp, J, d) }));
    return out;
  }
  return { build, E, T, on, lock, earFrame };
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
  /** Curly fur: soft rounds along both sides of a tube, and round its free end. */
  function fleece(b, root) {
    const out = [];
    let run = 0;
    for (let i = 1; i < b.length; i++) {
      const p = b[i - 1],
        q = b[i],
        dx = q[0] - p[0],
        dy = q[1] - p[1],
        l = Math.hypot(dx, dy);
      run += l;
      if (run < 27 || (root && q[3] < 0.3)) continue;
      run = 0;
      for (const d of [-1, 1]) {
        const r = 15.5 + ((i * 7 + d * 3) % 5) * 0.8,
          o = q[2] - r + 4.6;
        out.push([q[0] + (d * dy * o) / (l || 1), q[1] - (d * dx * o) / (l || 1), r]);
      }
    }
    return out;
  }
  function cone(px, py, a, b, ra, rb) {
    const bx = b[0] - a[0],
      by = b[1] - a[1],
      l2 = bx * bx + by * by,
      rr = ra - rb,
      a2 = l2 - rr * rr,
      x = px - a[0],
      y = py - a[1];
    if (a2 <= 1e-6) return ra > rb ? Math.hypot(x, y) - ra : Math.hypot(px - b[0], py - b[1]) - rb;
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
    const b = s.beads || beads(s.p, s.lock ? 6 : s.p.length < 4 ? 14 : 8),
      E = new Float64Array(b.length + 2),
      puffs = s.curl ? fleece(b, s.root) : [],
      R = Math.max(...b.map((q) => q[2])) + (s.curl ? 6 : 0);
    const grow = b.map((q) => (s.root ? clamp01((q[3] - 0.12) / 0.38) : 1));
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
          wide = (i) => b[i][2] + w * grow[i] + (1 - grow[i]) * more,
          n = b.length;
        let d = 1e9,
          best = 1e9;
        E[0] = E[n + 1] = 1e9;
        for (let i = 0; i < n; i++) {
          const x = px - b[i][0],
            y = py - b[i][1],
            e = Math.sqrt(x * x + y * y) - wide(i);
          E[i + 1] = e;
          if (e < best) best = e;
        }
        for (let i = 0; i < n; i++) {
          const e = E[i + 1];
          if (e > best + 2 || e > E[i] || e > E[i + 2]) continue;
          if (i) d = Math.min(d, cone(px, py, b[i - 1], b[i], wide(i - 1), wide(i)));
          if (i < n - 1) d = Math.min(d, cone(px, py, b[i], b[i + 1], wide(i), wide(i + 1)));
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
  /** Where a limb's outline and the body's nearly meet, the sliver between them is inked in. */
  const closeUp = (q, body, c) =>
    P(
      c.dark,
      Trace.shape(
        (x, y) => {
          const a = q.at(x, y - DROP) - EDGE,
            b = body.at(x, y);
          return Math.max(b, a - 7, a - b - 5.5);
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
      body = Trace.shape((x, y) => g.at(x, y), box),
      edge = w ? Trace.shape((x, y) => g.at(x, y - DROP, w), box) : '',
      lit = Trace.shape(
        o.lit || ((x, y) => Math.max(g.at(x, y, -0.4, 'skin'), g.at(x + sx, y + sy, 0, true))),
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
    const z = (x, y) => {
      let m = -0.6;
      for (const [cx, cy, cz, a, b, c] of sp.skull) {
        const u = 1 - ((x - cx) / a) ** 2 - ((y - cy) / b) ** 2;
        if (u <= 0) continue;
        const e = cz + c * Math.sqrt(u),
          h = Math.max(0, 0.55 - Math.abs(m - e)) / 0.55;
        m = Math.max(m, e) + h * h * 0.55 * 0.25;
      }
      return m;
    };
    const held = (x, y) =>
      sp.skull.some(([cx, cy, , a, b]) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 < 0.97);
    const put = (x, y) => {
      // A mark that runs off the face stops at its edge.
      for (let i = 0; i < 24 && !held(x, y); i++) {
        x *= 0.975;
        y = -0.4 + (y + 0.4) * 0.975;
      }
      return see(at(J.head, x, y, z(x, y)));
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
        ...sp.skull.map(([cx, cy, , a, b]) => {
          const u = 1 - ((y - cy) / b) ** 2;
          return u > 0 ? cx + a * Math.sqrt(u) : 0;
        })
      );
    return { z, put, lay, normal, side };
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
const MOOD = {
  friendly: { mouth: 'smile' },
  happy: { mouth: 'grin', low: 0.14, brow: [0.12, 0] },
  joyful: { mouth: 'laugh', eye: 'arc', brow: [0.24, 0] },
  laughing: { mouth: 'laugh', eye: 'squeeze', brow: [0.2, -4], tears: 1 },
  wink: {
    mouth: 'smirk',
    eye: ['arc', 'open'],
    low: 0.1,
    brow: [
      [-0.02, 0],
      [0.22, 0],
    ],
  },
  loving: { mouth: 'grin', eye: 'heart', brow: [0.16, -4], blush: 1 },
  starstruck: { mouth: 'laugh', eye: 'star', brow: [0.3, -4] },
  surprised: { mouth: 'o', iris: 0.86, wide: 1.08, brow: [0.34, 0] },
  curious: {
    mouth: 'hmm',
    brow: [
      [0.06, 6],
      [0.38, -8],
    ],
    up: [0.1, 0],
  },
  focused: { mouth: 'flat', up: 0.26, low: 0.14, tilt: 6, brow: [-0.12, 12] },
  sceptical: {
    mouth: 'smirk',
    up: [0.42, 0.04],
    tilt: [4, 0],
    brow: [
      [-0.18, 8],
      [0.36, -8],
    ],
  },
  worried: { mouth: 'wobble', iris: 0.86, brow: [0.16, -24], up: 0.08, tilt: -8 },
  sad: { mouth: 'frown', up: 0.3, tilt: -16, brow: [0.02, -26], look: 'down' },
  sleepy: { mouth: 'flat', up: 0.56, tilt: -2, brow: [0.02, -6] },
  asleep: { mouth: 'tiny', eye: 'shut', brow: [0.02, -4] },
  cheeky: {
    mouth: 'tongue',
    eye: ['open', 'arc'],
    low: 0.12,
    brow: [
      [0.24, -4],
      [0.02, 6],
    ],
  },
  determined: { mouth: 'press', up: 0.24, low: 0.12, tilt: 20, brow: [-0.14, 24] },
  grumpy: { mouth: 'frown', up: 0.36, tilt: 16, brow: [-0.2, 22], look: 'ahead' },
  embarrassed: { mouth: 'wobble', eye: 'squeeze', brow: [0.1, -20], blush: 1 },
  amazed: { mouth: 'gasp', wide: 1.1, iris: 0.94, brow: [0.42, -4], look: 'up' },
  proud: { mouth: 'grin', eye: 'arc', brow: [0.18, 6] },
  content: { mouth: 'smile', eye: 'shut', brow: [0.08, -2] },
  attentive: { mouth: 'smile', wide: 1.04, brow: [0.26, -2] },
  unimpressed: { mouth: 'press', up: 0.44, tilt: 2, brow: [-0.08, 2] },
  yawning: { mouth: 'yawn', eye: 'squeeze', brow: [0.2, -10] },
};
const LOOK = {
  ahead: [0, 0],
  viewer: [0, 0],
  left: [-1, 0.05],
  right: [1, 0.05],
  up: [0.25, -0.95],
  down: [0, 0.95],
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

  // Held in one hand. The grip is at 0, 0; `front` is drawn over the hand.
  const HELD = {
    lollipop: (c) =>
      L('#d9c7ab', 15, 'M0 74V-58') +
      L(WHITE, 9, 'M0 74V-58') +
      ell(0, -104, 60, 60, c.deep) +
      ell(0, -106, 54, 54, c.brand) +
      L(c.on, 9, 'M0-106c0-14 20-14 22 2c2 22-24 32-42 20c-24-16-18-54 10-64c30-10 58 8 60 38') +
      L(c.lit, 7, 'M-42-118Q-38-140-18-148'),
    tea: (c, d) =>
      g(
        'scale(' + -d + ' 1)',
        L(c.deep, 25, 'M-30-34C6-42 10 30-34 22') +
          L(c.brand, 13, 'M-30-34C6-42 10 30-34 22') +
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
      box(-44, -122, 88, 158, 19, c.deep) +
      box(-39, -118, 78, 149, 15, c.brand) +
      box(d < 0 ? 0 : -32, -110, 32, 34, 10, c.deep) +
      ell(d < 0 ? 16 : -16, -100, 7.5, 7.5, '#dfe6ee') +
      ell(d < 0 ? 16 : -16, -100, 4, 4, INK) +
      ell(d < 0 ? 16 : -16, -84, 5, 5, '#dfe6ee') +
      spark(0, -44, 0.7, c.on),
    balloon: (c) =>
      L('#8a91a0', 4, 'M0 60C-14 20 12-30 2-80S20-150 14-172') +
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
    magnifier: (c) =>
      L(c.deep, 30, 'M0 66V-16') +
      L(c.brand, 20, 'M0 64V-16') +
      ell(0, -84, 66, 66, c.deep) +
      ell(0, -84, 60, 60, c.brand) +
      ell(0, -84, 45, 45, '#e4f5fb') +
      P('#c3e4ef', 'M-34-55A45 45 0 0 0 40-105A45 45 0 0 1-34-55Z') +
      L(WHITE, 8, 'M-28-92Q-24-114-4-118'),
    'gum-leaves': () => {
      const leaf = (x, y, r, k) =>
        g(
          'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + k + ')',
          P('#3f6b57', 'M0 4C-26-22-22-78 8-112C28-72 24-24 0 4Z') +
            P('#6fa083', 'M1-2C-20-26-16-74 8-104C22-70 19-26 1-2Z') +
            L('#9cc4a8', 3.5, 'M2-8Q-2-54 7-92')
        );
      return (
        L('#7a5a43', 9, 'M0 66Q-6 0 4-70Q8-100 2-128') +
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
      );
    },
    trophy: () =>
      box(-30, 40, 60, 24, 6, INK) +
      P('#a8691a', 'M-12-18H12L18 42H-18Z') +
      L('#a8691a', 22, 'M-40-104C-96-110-84-42-30-40M40-104C96-110 84-42 30-40') +
      L('#f6b73c', 12, 'M-40-104C-96-110-84-42-30-40M40-104C96-110 84-42 30-40') +
      P('#a8691a', 'M-58-128H58C58-50 36-12 0-12S-58-50-58-128Z') +
      P('#f6b73c', 'M-52-124H52C51-54 32-18 0-18S-51-54-52-124Z') +
      ell(0, -126, 57, 12, '#a8691a') +
      ell(0, -126, 50, 8, '#7c4a10') +
      L('#ffe19a', 9, 'M-36-102Q-34-66-20-46') +
      spark(6, -70, 0.85, WHITE),
    megaphone: (c, d) =>
      g(
        'scale(' + d + ' 1)',
        box(-13, -30, 26, 76, 11, c.deep) +
          g(
            'rotate(-14 0 -58)',
            P(c.deep, 'M-44-86L30-88L132-138V22L30-28L-44-30Z') +
              P(c.brand, 'M-38-80L32-82L126-128V12L32-34L-38-36Z') +
              P(c.lit, 'M-34-76L34-78L122-120V-104L34-66L-34-64Z') +
              ell(130, -58, 24, 80, c.deep) +
              ell(130, -58, 18, 72, c.on) +
              ell(131, -58, 9, 36, c.brand) +
              box(-60, -84, 24, 52, 9, c.deep)
          ) +
          L(c.brand, 10, 'M176-118L204-134M186-72H218M178-26L204-12')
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
      P(c.deep, 'M-100-74Q-100-86-88-86H88Q100-86 100-74V64H-100Z') +
      P(c.brand, 'M-94-72Q-94-80-86-80H86Q94-80 94-72V58H-94Z') +
      P(c.lit, 'M-94-72Q-94-80-86-80H-20L-94 40Z', ' opacity=".5"') +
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
  /** The tips of a hand over the edge of something: two or three soft fingers. */
  const tips = (c, d, y0 = 0) =>
    [-19, 0, 19].map((y) => box(-24, y0 + y - 11.5, 43, 23, 11.5, c.dark)).join('') +
    [-19, 0, 19].map((y) => box(-20, y0 + y - 8, 36, 16, 8, c.fur)).join('');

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
  return {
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
    tips,
    glasses,
    HATS,
    headphones,
    crown,
    HEART,
    SPARK,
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
    const chatter = (list) =>
      run(
        'scale',
        D,
        beats(per(0.9), list).map(([t, v]) => [t, 1, 1 - v])
      );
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
      [lift, bt] = browOf(mood.brow, i),
      f = (v) => n1(v * R);
    // A brow is a tapered stroke with weight at its inner end.
    const by = -(sp.brow + lift * 0.62) * S * 0.98 - 3,
      a = (-bt * d * Math.PI) / 180,
      w = S * 0.33,
      turnB = (x, y) => [x * Math.cos(a) - y * Math.sin(a), by + x * Math.sin(a) + y * Math.cos(a)],
      at2 = (x, y) => turnB(x, y).map(n1).join(' '),
      brow = P(
        c.brow,
        'M' +
          at2(-w, 4) +
          'Q' +
          at2(-w * 0.12, -14) +
          ' ' +
          at2(w, 4) +
          'Q' +
          at2(0, 0.5) +
          ' ' +
          at2(-w, 4) +
          'Z',
        ' stroke="' + c.brow + '" stroke-width="3.4" stroke-linejoin="round"'
      );
    const lash = (dd, k = 1) => L(c.lash, 8.5 * k, dd);
    // A closed eye behind a hand leaves nothing to see, not even the end of its line.
    if (veiled && (['arc', 'shut', 'squeeze'].includes(kind) || st.blink >= 1)) return brow;
    if (kind === 'arc' || st.blink >= 1)
      return (
        brow + lash('M' + f(-0.72) + ' ' + f(0.2) + 'Q0 ' + f(-0.78) + ' ' + f(0.72) + ' ' + f(0.2))
      );
    if (kind === 'shut')
      return (
        brow +
        lash('M' + f(-0.72) + ' ' + f(-0.08) + 'Q0 ' + f(0.62) + ' ' + f(0.72) + ' ' + f(-0.08))
      );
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
        ell(0, 0, R * 0.36 * (mood.iris || 1) * (st.wideEyes ? 1.35 : 1), R * 0.72, '#14162a') +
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
      curveL = (x) => {
        const u = x / X;
        return yl + H * 0.22 - H * 0.28 * (1 - u * u);
      };
    const hole =
      up > 0.02 || low > 0.02
        ? Trace.shape(
            (x, y) =>
              Math.max(
                oval.at(x, y),
                up > 0.02 ? (curveU(x) - y) * 0.95 : -99,
                low > 0.02 ? (y - curveL(x)) * 0.95 : -99
              ),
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
    // The line of the upper lid follows the opening and runs past it a little at the outside.
    let lid;
    if (up > 0.12) {
      // Where the lid is higher than the eye the line keeps to the rim, and it stops before it runs down the side.
      const q = [];
      for (let i = 0; i <= 16; i++) {
        const x = (-1 + i / 8) * R * 0.985,
          top = -H * Math.sqrt(1 - (x / R) ** 2),
          y = curveU(x);
        if (y > -top) continue;
        if (y < top && top > -H * 0.62) continue;
        q.push([x, Math.max(top, y)]);
      }
      lid = Trace.through(q, true);
    }
    const inner =
      ell(0, 0, R + 1, H + 1, white) +
      P(
        tone,
        'M' +
          n1(-R * 1.1) +
          ' ' +
          n1(up > 0.12 ? yu + 9 : -H * 0.2) +
          'Q0 ' +
          n1(up > 0.12 ? yu + 4 : -H * 0.98) +
          ' ' +
          n1(R * 1.1) +
          ' ' +
          n1(up > 0.12 ? yu + 9 : -H * 0.2) +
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
      (up > 0.12 ? L(c.line, 7.5, lid) : P(c.line, crescent(R, H, 6.5))) +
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
      ) + ell(-w * 0.26, -h * 0.56, w * 0.38, h * 0.2, '#7a7188')
    );
  }
  // Mouths, 62 px wide at their natural size. `open` holds a mouth to look into, `line` a lip.
  const MOUTH = {
    smile: { line: 'M-29-5Q0 24 29-5' },
    smirk: { line: 'M-26 2Q4 20 29-10' },
    hmm: { line: 'M-20 6Q0-2 22 2' },
    flat: { line: 'M-20 4Q0 8 20 4' },
    press: { line: 'M-24 8Q0-1 24 8' },
    tiny: { line: 'M-13 2Q0 12 13 2' },
    frown: { line: 'M-24 14Q0-9 24 14' },
    wobble: { line: 'M-26 8Q-18-4-9 5T9 5T26 4' },
    grin: {
      open: 'M-33-8Q0 6 33-8Q32 29 0 31Q-32 29-33-8Z',
      tongue: [0, 28, 20, 13],
      teeth: 'M-27-4Q0 7 27-4L24 4Q0 14-24 4Z',
    },
    laugh: {
      open: 'M-38-12Q0 2 38-12Q40 41 0 44Q-40 41-38-12Z',
      tongue: [0, 38, 25, 18],
      teeth: 'M-32-7Q0 5 32-7L30 4Q0 16-30 4Z',
    },
    o: { open: 'M0-13C15-13 17 24 0 25C-17 24-15-13 0-13Z' },
    gasp: { open: 'M0-15C28-15 27 39 0 41C-27 39-28-15 0-15Z', tongue: [0, 38, 17, 12] },
    yawn: { open: 'M0-18C33-18 34 46 0 48C-34 46-33-18 0-18Z', tongue: [0, 43, 21, 16] },
    tongue: { line: 'M-30-6Q0 20 30-6', out: 1 },
  };
  // A cat smiles in two curves that meet under the nose. `top` is where the line from the nose ends.
  const CAT = {
    smile: { line: 'M-29-9Q-15 13 0-4Q15 13 29-9', top: -4 },
    smirk: { line: 'M-25-3Q-13 10 0-4Q15 14 31-13', top: -4 },
    tiny: { line: 'M-15-4Q-7 6 0-3Q7 6 15-4', top: -3 },
    tongue: { line: 'M-29-9Q-15 13 0-4Q15 13 29-9', out: 1, top: -4 },
    hmm: { line: 'M-20 6Q0-2 22 2', top: 1 },
    flat: { line: 'M-20 4Q0 8 20 4', top: 6 },
    press: { line: 'M-24 8Q0-1 24 8', top: 3 },
    frown: { line: 'M-24 14Q0-9 24 14', top: 2 },
    wobble: { line: 'M-26 8Q-18-4-9 5T9 5T26 4', top: 3 },
  };
  const mouthOf = (sp, name) => (sp.mouth.cat && CAT[name]) || MOUTH[name] || MOUTH.smile;
  function mouthArt(sp, st, c, m) {
    if (st.hush) return ''; // out of sight behind an edge
    const M = mouthOf(sp, st.mouth),
      k = (sp.mouth.w * S) / 33,
      s = (d) => g('scale(' + k.toFixed(3) + ')', d);
    let art = '';
    // A wide mouth gives a little where the chin is close.
    const [, cy, , , cb] = sp.skull[sp.skull.length - 1],
      deep = M.open
        ? Math.max(...(M.open.match(/-?\d+/g) || []).map(Number).filter((v, i) => i % 2))
        : 0,
      fit = M.open
        ? Math.max(0.84, Math.min(1, ((sp.mouth.y - (cy - cb) - 0.12) * S) / (deep * k)))
        : 1;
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
        L(c.lip, 6 / k, M.open);
      if (fit < 1) art = g('scale(1 ' + fit.toFixed(3) + ')', art);
    } else
      art =
        (M.out
          ? P('#ef7f86', 'M-12 4Q0 9 14 3Q17 32 2 33Q-13 32-12 4Z') + L('#cf5a66', 3 / k, 'M1 9V21')
          : '') + L(c.lip, 7 / k, M.line);
    const stem =
      sp.nose.kind === 'koala' || sp.nose.kind === 'none'
        ? ''
        : L(
            c.lip,
            5.5 / k,
            sp.mouth.cat
              ? 'M0-21V' + (M.open ? -5 : M.top)
              : 'M0-' +
                  n1(((sp.nose.y - sp.mouth.y - sp.nose.h * 0.8) * S) / k) +
                  'V' +
                  (M.open ? -3 : M.line ? 5 : 0)
          );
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
    if (key === 'paw' && sp.paw)
      return { ...base, fur: sp.paw, shade: shadeOf(sp.paw, 0.8), light: sp.fur };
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
  const poly = (list) => 'M' + list.map((q) => n1(q[0]) + ' ' + n1(q[1])).join('L');

  function figure(J, st, dark, c) {
    const { sp } = J,
      F = Figure.build(J, st.prop !== 'none' ? st.prop : ''),
      C = colours(sp, 'fur', dark),
      PAW = colours(sp, 'paw', dark),
      m = st.motion,
      face = Flat.faceOf(sp, J),
      all = [];
    const keep = (q) => (all.push(q.box), q),
      toCam = (v) => Flat.facing(v),
      depth = (p) => see(p)[2];
    const moved = (anim, art) => (anim ? '<g>' + anim + art + '</g>' : art);
    const cc = {
      line: C.dark === sp.rim ? sp.dark : sp.line,
      lid: sp.lid || sp.fur,
      brow: sp.pale || sp.dark,
      lash: sp.pale || C.dark,
      lip: sp.lip || (sp.pale && sp.mouth.cat ? sp.pale : INK),
    };

    // ── tail ──
    let tailArt = '';
    if (F.tail) {
      const t = keep(group([{ ...F.tail, root: 0 }]));
      tailArt = solid(t, C, { light: [6, 10] }).art;
      const b = dist2(F.tail).beads;
      if (sp.spots?.tail) {
        // From side to side along the tail, and never two so close that they run together.
        const set = [];
        for (const [t, side, r] of [
          [0.38, -0.36, 8.5],
          [0.52, 0.4, 10.5],
          [0.66, -0.38, 9],
          [0.79, 0.34, 11],
          [0.91, -0.3, 8],
        ]) {
          const i = Math.round(t * (b.length - 1)),
            q = b[i],
            p = b[Math.max(0, i - 2)],
            n = b[Math.min(b.length - 1, i + 2)],
            l = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1,
            x = q[0] - ((n[1] - p[1]) / l) * side * q[2],
            y = q[1] + ((n[0] - p[0]) / l) * side * q[2];
          if (set.some((v) => Math.hypot(v[0] - x, v[1] - y) < v[2] + r + 6)) continue;
          set.push([x, y, r]);
          tailArt += ell(x, y, r, r * 0.96, sp.spots.c);
        }
      }
      const root = see(J.tail[1]);
      tailArt = joint('tail', root, moved(m.tail && m.tail(root), tailArt), 'tail' + st.tag);
    }

    // ── legs: a planted leg belongs to the body, a raised or folded one is a shape of its own ──
    const torso = F.torso.filter((q) => !q.only3).map(dist2),
      hipZ = depth(J.back[0]),
      merged = [],
      legArt = ['', ''],
      legBack = ['', ''];
    F.legs.forEach((leg) => {
      const ahead = Math.max(depth(leg.knee), depth(leg.ankle)) - hipZ;
      leg.own =
        J.P.sit ||
        leg.foot[8] < 0.75 ||
        ahead > sp.rp * 0.62 ||
        depth(leg.ankle) < hipZ - 0.8 ||
        !!J.P.air;
      leg.behind = leg.own && depth(leg.ankle) < hipZ - 0.5;
      if (!leg.own) merged.push(dist2({ ...leg.limb, root: 0 }));
    });
    const body = keep(group([...torso, ...merged], 26)),
      torsoOnly = group(torso, 26),
      B = solid(body, C, { light: [10, 15] });
    const footArt = (leg) => {
      const f = leg.foot,
        q = keep(group(leg.pad));
      let a = solid(q, PAW, { light: [4, 7] }).art;
      const { l, w, h } = sp.foot;
      if (toCam([-f[3], -f[4], -f[5]]) > 0.45) {
        // The sole faces us: show the pads.
        const flat = [
          ...f.slice(0, 3),
          ...f.slice(6, 9),
          -f[3],
          -f[4],
          -f[5],
          ...at(f, 0, -h * 0.9, 0),
        ];
        a += Flat.lay(
          flat,
          ell(0, -l * 0.02 * S, w * 0.52 * S, l * 0.24 * S, sp.pad) +
            [-1, 0, 1]
              .map((j) =>
                ell(
                  j * w * 0.52 * S,
                  -(l * (0.56 - Math.abs(j) * 0.05)) * S,
                  w * 0.2 * S,
                  w * 0.24 * S,
                  sp.pad
                )
              )
              .join('')
        );
      } else if (toCam([f[6], f[7], f[8]]) > 0.1 && f[7] > -0.3 && f[7] < 0.4)
        for (const j of [-1, 1]) {
          const p = see(at(f, j * w * 0.27, h * 0.05, l * 0.56 + w * 0.4)),
            r = see(at(f, j * w * 0.26, h * 0.62, l * 0.56 - w * 0.06));
          a += L(PAW.dark, 4.5, 'M' + n1(p[0]) + ' ' + n1(p[1]) + 'L' + n1(r[0]) + ' ' + n1(r[1]));
        }
      return a;
    };
    F.legs.forEach((leg, i) => {
      let a = '';
      if (leg.own) {
        a = solid(keep(group([leg.limb])), C, { light: [7, 11] }).art;
        if (sp.spots) {
          const b = dist2(leg.limb).beads,
            p = b[Math.round(0.42 * (b.length - 1))];
          a += ell(p[0] + 3, p[1] - 6, 10, 9.5, sp.spots.c);
        }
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
    if (sp.rufous) {
      const s = group([
        { t: 'E', f: frame(J.chest, 0, 0.25, -0.1), r: [sp.rc * 1.3, 1.15, sp.rc * 1.2] },
      ]);
      bodyArt += P(
        Things.mixed(sp.fur, sp.rufous, 0.55),
        Flat.inside(s, (x, y) => torsoOnly.at(x, y) + 1)
      );
    }
    if (!sp.tako && toCam(fwd) > 0.1) {
      const q = patch(0.7, 0.08);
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
    const placed = [];
    if (sp.spots)
      for (const [x, y, r] of sp.spots.body) {
        const t = clampT((y + 0.4) / 2.4),
          R = sp.rp + (sp.rc - sp.rp) * t,
          z = Math.sqrt(Math.max(0, R * R - x * x)) * 0.98,
          q = at(J.pelvis, x, y, z);
        if (toCam(dir(J.pelvis, x, 0, z)) <= R * 0.25) continue;
        // A spot sits in the fur between the pale belly and the outline, or it is left out.
        const p = see(q).slice(0, 2),
          bib = patch(0.7, 0.08),
          s = r * S;
        while (bib.at(...p) < s + 5 && torsoOnly.at(...p) < 0) p[0] += Math.sign(x);
        if (
          torsoOnly.at(...p) > -s * 0.75 - 4 ||
          placed.some((o) => Math.hypot(o[0] - p[0], o[1] - p[1]) < 34)
        )
          continue;
        placed.push(p);
        bodyArt += ell(...p, s * 0.92, s, sp.spots.c);
      }

    // ── Tako's resting arms ──
    const skirt = (F.skirt || []).map((q) => {
      const b = dist2(q.p).beads,
        s = solid(keep(group([q.p])), C, { light: [6, 10] });
      let a = s.art;
      for (const r of [
        [0.6, 7.5],
        [0.7, 6.5],
        [0.79, 5.5],
        [0.87, 4.4],
      ]) {
        const k = b[Math.round(r[0] * (b.length - 1))],
          o = b[Math.max(0, Math.round(r[0] * (b.length - 1)) - 1)],
          l = Math.hypot(k[0] - o[0], k[1] - o[1]) || 1,
          side = q.a > 0 || q.a === 180 ? -1 : 1;
        a += ell(
          k[0] + ((k[1] - o[1]) / l) * k[2] * 0.34 * -side,
          k[1] - ((k[0] - o[0]) / l) * k[2] * 0.34 * -side,
          r[1],
          r[1],
          sp.pad
        );
      }
      return { z: Math.cos((q.a * Math.PI) / 180), a };
    });

    // ── head ──
    const locks = F.locks.filter((q) => q.lock || sp.curl),
      headG = keep(group([...F.skull, ...locks].map(dist2), 16)),
      skullG = group(F.skull.map(dist2), 16),
      HS = solid(headG, C, {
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
      blob: (id, col, pts) =>
        P(col, Trace.through(pts.map(([x, y, z]) => [...face.put(x, y).slice(0, 2), z]))),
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
            (st.mood.blush ? 0.56 : 0.46) * S,
            (st.mood.blush ? 0.3 : 0.21) * S,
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
        [-1.05, 1.72, -20],
        [0.15, 2.12, 8],
        [1.12, 1.58, 30],
        [-0.35, 1.36, -8],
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
    for (const i of [0, 1])
      headArt += layer(
        SIDE[i] + '-eye',
        st.tag,
        Flat.lay(
          face.lay((i ? 1 : -1) * sp.eye.x, sp.eye.y, 0.5),
          eyeArt(sp, st, i, cc, st.tag, m, veiled((i ? 1 : -1) * sp.eye.x))
        )
      );
    headArt += layer(
      'mouth',
      st.tag,
      Flat.lay(face.lay(0, sp.mouth.y, 0.35), mouthArt(sp, st, cc, m))
    );
    if (sp.nose.kind !== 'none')
      headArt += layer(
        'nose',
        st.tag,
        Flat.lay(face.lay(0, sp.nose.y, 0.3, sp.nose.d * 0.55), noseArt(sp))
      );
    if (st.mood.tears)
      for (const d of [-1, 1]) {
        const q = face.put(d * (sp.eye.x + sp.eye.r * 1.12), sp.eye.y - 0.06);
        headArt += g(
          'translate(' + n1(q[0]) + ' ' + n1(q[1]) + ') rotate(' + d * -38 + ')',
          P('#6db9ea', 'M0-17C13 2 13 15 0 16C-13 15-13 2 0-17Z') + ell(-3.5, 6, 3, 4, WHITE)
        );
      }

    // ── ears ──
    let earBox = null;
    const earArt = F.ears.map((e) => {
      const q = keep(group(e.p, 12)),
        ec = colours(sp, e.p[0].m === 'ear' ? 'ear' : 'fur', dark),
        E = sp.ears,
        put = (x, y, z) => see(at(e.f, x * e.d, y, z)).slice(0, 2),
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
          // Pale fur grows across the opening from the inner edge.
          const f = (x, y, z) => [...put(x * rx, y * ry, 0.85 * rz), z];
          a += P(
            sp.light,
            Trace.through([
              f(-0.9, 0.7),
              f(-0.3, 0.64),
              f(0.24, 0.52, 1),
              f(-0.02, 0.36),
              f(0.06, 0.24),
              f(0.5, 0.14, 1),
              f(0.12, 0),
              f(0.14, -0.12),
              f(0.56, -0.28, 1),
              f(0.1, -0.38),
              f(0.06, -0.5),
              f(0.38, -0.68, 1),
              f(-0.2, -0.78),
              f(-0.7, -0.9),
              f(-1, -0.1),
            ])
          );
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
              ].map(([x, y, z]) => [...put(x, y, 0.8), z]),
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
              ].map(([x, y, z]) => [...put(x, y, 0.8), z]),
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
    const ON_FACE = ['chin', 'mouth', 'brow', 'cheek', 'ear'];
    const arms = J.arms.map((a, i) => {
      const { limb, hand } = F.arms[i],
        beads = dist2(limb).beads,
        f = a.hand,
        s = sp.hand,
        n = beads.length - 1,
        lo = Math.round(n * 0.4),
        hi = Math.round(n * 0.8),
        part = (list, root) => ({
          t: 'T',
          m: 'arm',
          k: 0.42,
          root,
          beads: list.map((q, j) => [q[0], q[1], q[2], j / (list.length - 1), q[4], q[5]]),
        });
      // Folded tentacles are outlined all along, and the tip of the one behind is out of sight.
      const folded = sp.tako && a.name === 'fold',
        tucked = folded && !i;
      let upperArm = beads.slice(0, hi + 1);
      const draw2 = (shapes, more = true, whole = false, edge) => {
        const q = keep(group([...shapes, ...(more && !tucked ? hand : [])], 9));
        let art =
          (!whole || m.arm[i] || J.skirt ? '' : Flat.closeUp(q, body, C)) +
          solid(q, C, { light: [6, 10], edge }).art;
        if (more && sp.paw) art += solid(group(hand), PAW, { edge: 0, light: [5, 8] }).art;
        // The tip of a tentacle curls in front of itself, with an outline of its own.
        if (more && sp.tako && !tucked) {
          const b = dist2(hand[0]).beads;
          art += solid(group([part(b.slice(Math.round(b.length * 0.45)), 1)]), C, {
            light: [5, 8],
          }).art;
        }
        if (more) art += marks();
        return art;
      };
      const marks = () => {
        let art = '';
        if (sp.tako) {
          const b = dist2(hand[0]).beads;
          if (a.kind === 'open')
            for (const [t, r] of [
              [0.4, 7],
              [0.55, 6],
              [0.7, 4.8],
            ]) {
              const q = b[Math.round(t * (b.length - 1))];
              art += ell(q[0], q[1], r, r, sp.pad);
            }
          return art;
        }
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
        if (a.kind === 'open' || a.kind === 'clasp' || Math.abs(facing) < 0.4) return art;
        const sgn = facing > 0 ? 1 : -1,
          crease = (x0, y0, x1, y1) => {
            const p = see(at(f, x0 * s, y0 * s, sgn * 0.42 * s)),
              r = see(at(f, x1 * s, y1 * s, sgn * 0.4 * s));
            return L(
              PAW.dark,
              4.5,
              'M' + n1(p[0]) + ' ' + n1(p[1]) + 'L' + n1(r[0]) + ' ' + n1(r[1])
            );
          };
        if (a.kind === 'paw')
          return crease(-0.15, 0.98, -0.14, 0.7) + crease(0.15, 0.98, 0.14, 0.7);
        return crease(-0.36, 0.52, 0.02, 0.54) + crease(-0.34, 0.3, 0.0, 0.32);
      };
      const spotsOn = (from, to) =>
        sp.spots
          ? sp.spots.arm
              .filter(([t]) => t >= from && t < to)
              .map(([t, r], j) => {
                const p = beads[Math.round(t * (beads.length - 1))],
                  o = beads[Math.round(sp.spots.arm[0][0] * (beads.length - 1))];
                if (j && Math.hypot(p[0] - o[0], p[1] - o[1]) < 34) return '';
                return ell(p[0], p[1] - 3, r * S, r * S, sp.spots.c);
              })
              .join('')
          : '';
      const inHand = (from) => {
        if (st.holds !== i || !Things.HELD[st.prop]) return '';
        const art = Things.HELD[st.prop](c, a.d),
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
            }[st.prop] || 120,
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
        return (
          '<g transform="translate(' +
          n1(o[0]) +
          ' ' +
          n1(o[1]) +
          ') rotate(' +
          n1(r) +
          ')">' +
          art +
          '</g>' +
          draw2([part(beads.slice(from), 1)])
        );
      };
      const near = Math.round(n * 0.2);
      let art, fore;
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
          past = spotsOn(at2 / n, 1) + inHand(at2);
        upperArm = beads.slice(0, at2 + 1);
        art =
          turn(P(C.dark, solid(keep(group(low, 9)), C).edge)) +
          draw2([part(upperArm, 1)], false) +
          spotsOn(0, at2 / n);
        fore = turn(draw2([part(beads.slice(at2), 1)]) + past);
        art += turn(draw2([part(beads.slice(at2), 1)], true, false, 0) + past);
      } else {
        art = draw2([part(beads, folded ? 0 : 1)], true, true) + spotsOn(0, 1) + inHand(near);
        fore = draw2([part(beads.slice(lo), 1)]) + spotsOn(0.6, 1) + inHand(near);
      }
      // Does the far end pass in front of the face?
      let hits = 0;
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
          hits += p[2] > face.z(p[0], p[1]) - 0.15 ? 1 : -1;
        // Or in front of an ear that hangs?
        for (const e of (F.ears[i]?.drop || []).slice(1).map((o) => Sculpt.into(J.head, o)))
          if (Math.hypot(p[0] - e[0], p[1] - e[1]) < 1.1) hits += p[2] > e[2] + 0.5 ? 1 : -1;
      }
      const over = ON_FACE.includes(a.name) || hits > 0;
      const shoulder = see(a.shoulder),
        wrap = (x, name) =>
          joint(
            i ? 'armFarAngle' : 'armNearAngle',
            shoulder,
            m.arm[i] ? moved(m.arm[i](shoulder), x) : x,
            SIDE[i] + name + st.tag
          );
      return {
        art: wrap(art, '-arm'),
        back: wrap(Flat.rimOf([part(upperArm, 0)], C), '-arm-outline'),
        over: over && wrap(fore, '-forearm'),
        z: depth(a.wrist),
        behind: depth(a.wrist) < depth(J.chest.slice(9)) - 0.35,
      };
    });

    // ── something in both hands ──
    let both = '';
    if (st.holds === 2 && Things.BOTH[st.prop]) {
      const f = J.both,
        e = J.span * S,
        o = see(f.slice(9));
      all.push([o[0] - e - 30, o[1] - 100, o[0] + e + 30, o[1] + 110]);
      both = Flat.lay(
        f,
        Things.BOTH[st.prop](c) +
          (st.prop === 'laptop'
            ? ''
            : [-1, 1]
                .map((d) =>
                  g(
                    'translate(' +
                      n1(d * (e - 2)) +
                      ' ' +
                      (st.prop === 'heart' ? 8 : 6) +
                      ') scale(' +
                      -d +
                      ' 1)',
                    Things.tips(sp.paw ? PAW : C, d)
                  )
                )
                .join('')) +
          (st.board || '')
      );
    }

    // ── clothes ──
    const w = st.wear;
    let neck = '',
      onHead = '',
      pastHead = '',
      cape = '';
    if (w === 'scarf' || w === 'cape' || w === 'bandana') {
      const r = sp.rn * 1.13,
        band = group([
          {
            t: 'E',
            f: frame(J.chest, 0, sp.neck * 0.5, 0.1),
            r: [r + 0.28, w === 'scarf' ? 0.52 : 0.34, r + 0.3],
          },
        ]);
      const tone = { fur: c.brand, dark: c.deep, shade: Things.mixed(c.brand, c.deep, 0.45) };
      if (w === 'scarf') {
        const t = [
            at(J.chest, r * 0.62, sp.neck * 0.2, r * 0.95),
            at(J.chest, r * 0.78, -0.7, r * 1.12 + 0.25),
            at(J.chest, r * 0.7, -1.55, r * 1.1 + 0.45),
          ],
          strip = solid(
            group([
              {
                t: 'T',
                p: [
                  [...t[0], 0.3],
                  [...t[1], 0.4],
                  [...t[2], 0.42],
                ],
                k: 0,
              },
            ]),
            tone,
            { light: [5, 8] }
          ).art,
          b = see(t[2]);
        neck =
          strip +
          [-14, 0, 14]
            .map((x) => L(c.on, 5, 'M' + n1(b[0] + x) + ' ' + n1(b[1] + 6) + 'v14'))
            .join('') +
          L(c.on, 7, 'M' + n1(b[0] - 20) + ' ' + n1(b[1] - 12) + 'q20 8 40 0') +
          solid(band, tone, { light: [6, 11] }).art;
      } else if (w === 'bandana') {
        const q = [
          [-r * 0.95, 0.34],
          [0, 0.12],
          [r * 0.95, 0.34],
          [r * 0.72, -0.35],
          [0.06, -1.35, 1],
          [-r * 0.72, -0.35],
        ].map(([x, y, z]) => [
          ...see(
            at(
              J.chest,
              x,
              y + 0.05,
              Math.sqrt(Math.max(0.1, (r + 0.35) ** 2 - x * x)) + (y < 0 ? 0.12 : 0)
            )
          ).slice(0, 2),
          z,
        ]);
        neck =
          L(c.deep, 13, Trace.through(q)) +
          P(c.brand, Trace.through(q)) +
          [
            [-0.72, -0.02],
            [0, -0.24],
            [0.72, -0.02],
            [-0.34, -0.42],
            [0.36, -0.42],
            [0.03, -0.8],
          ]
            .map(([x, y]) => {
              const v = see(at(J.chest, x * 1.05, y, sp.rc + 0.3));
              return ell(v[0], v[1], 7, 7, c.on);
            })
            .join('') +
          solid(
            group([
              { t: 'E', f: frame(J.chest, 0, sp.neck * 0.62, 0.05), r: [r + 0.18, 0.24, r + 0.2] },
            ]),
            tone,
            { light: [4, 7] }
          ).art;
      } else {
        // A cape hangs from the shoulders and streams out behind when the body moves.
        const fly = J.P.air || J.P.ears === 'fly' ? 1 : 0,
          y0 = J.P.air || 0,
          pt = (x, y, z) => see([J.chest[9] + x, J.chest[10] + y, J.chest[11] + z]).slice(0, 2),
          low = J.chest[10] - y0 - (J.P.sit ? 0.5 : 0.75);
        const out = Math.max(r * 1.9, sp.rp + 1.2),
          right = Math.max(r * 2.35, sp.rp + 1.45);
        const e = [
          [...pt(-r * 0.75, 0.35, -0.4)],
          [...pt(r * 0.75, 0.35, -0.4)],
          [...pt(right * 0.84 + fly * 0.8, -low * 0.45, -1.4)],
          [...pt(right + fly * 2.6, -low * (0.95 - fly * 0.2), -1.6), 1],
          [...pt(r * 1.3 + fly * 1.3, -low * 0.93, -1.6)],
          [...pt(r * 0.3, -low * 1.02, -1.6)],
          [...pt(-out * 0.5 + fly * 0.4, -low * 0.94, -1.6)],
          [...pt(-out - 0.25 + fly * 0.35, -low, -1.6), 1],
          [...pt(-out * 0.86, -low * 0.45, -1.4)],
        ];
        for (const v of e) all.push([v[0] - 8, v[1] - 8, v[0] + 8, v[1] + 8]);
        cape =
          L(c.deep, 13, Trace.through(e)) +
          P(c.brand, Trace.through(e)) +
          [
            [0.45, 1.35, 0.7],
            [-0.5, -1.1, 0.8],
          ]
            .map(([a, b, k]) => {
              const p = pt(r * a, -0.6, -1),
                v = pt(r * b + fly * k * 1.2, -low * 0.9, -1.6);
              return L(
                c.deep,
                7,
                'M' +
                  n1(p[0]) +
                  ' ' +
                  n1(p[1]) +
                  'Q' +
                  n1((p[0] + v[0]) / 2) +
                  ' ' +
                  n1((p[1] + v[1]) / 2 + 12) +
                  ' ' +
                  n1(v[0]) +
                  ' ' +
                  n1(v[1])
              );
            })
            .join('');
        neck =
          solid(band, tone, { light: [5, 9] }).art +
          Flat.lay(
            frame(J.chest, 0, sp.neck * 0.2, r + 0.38),
            ell(0, 0, 17, 17, c.deep) + ell(0, 0, 12, 12, '#ffcb57')
          );
      }
    }
    if (w === 'bow-tie')
      neck = Flat.lay(
        frame(J.chest, 0, sp.neck * 0.05, sp.rc + 0.55),
        [-1, 1]
          .map((d) =>
            g(
              'scale(' + d + ' 1)',
              P(c.deep, 'M2-12C28-38 60-40 66-28C72-8 72 12 66 30C58 42 28 38 2 14Z') +
                P(c.brand, 'M4-9C28-31 54-34 60-24C65-8 65 10 60 25C53 35 28 32 4 11Z') +
                P(c.lit, 'M22-20C36-28 50-30 56-22Q46-12 24-12Z')
            )
          )
          .join('') +
          Things.box(-15, -17, 30, 36, 10, c.deep) +
          Things.box(-10, -12, 20, 26, 7, c.brand)
      );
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
      const set = Things.headphones(sp, J, face, c, sp.tako);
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
    art += layer('back-arms', st.tag, resting(skirt.filter((q) => q.z < -0.1)));
    // Limbs in front show their outline where they leave the body.
    const ahead = (F.skirt || []).filter((q, i) => skirt[i].z >= -0.1).map((q) => q.p);
    if (ahead.length) art += Flat.rimOf(ahead, C);
    for (const i of [0, 1]) art += legBack[i] + (under[i] ? '' : arms[i].back);
    art += layer('body', st.tag, bodyArt);
    art += layer('front-arms', st.tag, resting(skirt.filter((q) => q.z >= -0.1)));
    for (const i of [0, 1]) if (F.legs[i] && !F.legs[i].behind) art += legArt[i];
    art += layer('neckwear', st.tag, neck) + cast;
    // Ears stand behind the head. One that hangs down is in front, unless the head has turned it away.
    const away = F.ears.map((e) => !drop || toCam(dir(J.head, e.d, 0, 0)) < -0.13);
    if (away.includes(true)) art += headed(ears.filter((_, i) => away[i]).join(''), 'ears');
    for (const i of order) if (!under[i]) art += arms[i].art;
    both = layer('held', st.tag, both);
    if (both && J.both[10] < J.chest[10] - 1.4) art += both;
    art += headed(
      pastHead +
        headArt +
        ears.filter((_, i) => !away[i]).join('') +
        layer('headwear', st.tag, onHead),
      'head'
    );
    for (const i of order) if (arms[i].over) art += arms[i].over;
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
    const marks = [];
    if (sp.spots) {
      for (const [x, y, r] of [
        ...sp.spots.body,
        [-0.7, 0.5, 0.2, 1],
        [0.75, 0.1, 0.17, 1],
        [0.05, 1.2, 0.21, 1],
        [-0.8, 1.7, 0.16, 1],
        [0.8, 1.6, 0.2, 1],
        [-1.45, -0.2, 0.18, 1],
        [1.4, 0.9, 0.17, 1],
        [0, 2.3, 0.15, 1],
      ].map((q) => q)) {
        const back = marks.length >= sp.spots.body.length,
          t = clamp01((y + 0.4) / 2.4),
          R = sp.rp + (sp.rc - sp.rp) * t,
          z = Math.sqrt(Math.max(0, R * R - x * x));
        marks.push([...at(J.pelvis, x, y, back ? -z : z), r]);
      }
      // No spot sits between the legs, where only a sliver of one would show.
      const outward = (i, a) => (i ? -1 : 1) * Math.cos(a) > -0.1;
      const along = (p, list) => {
        for (const [t, a, r] of list) {
          const n = p.length - 1,
            u = t * n,
            i = Math.min(n - 1, u | 0),
            e = u - i,
            q = p[i].map((v, k) => v + (p[i + 1][k] - v) * e),
            v = unit(Rig.add(p[i + 1], p[i], -1)),
            s = unit(cross(v, [0.2, 0.3, 1])),
            w = cross(s, v),
            o = [0, 1, 2].map((k) => q[k] + (s[k] * Math.cos(a) + w[k] * Math.sin(a)) * q[3]);
          marks.push([...o, r]);
        }
      };
      for (const a of F.arms)
        along(a.limb.p, [
          [0.2, 2.2, 0.15],
          [0.45, 0.8, 0.18],
          [0.62, 2.6, 0.13],
          [0.7, -0.7, 0.16],
          [0.35, 4, 0.16],
        ]);
      F.legs.forEach((g, i) =>
        along(
          g.limb.p,
          [
            [0.2, i ? 2.2 : 1, 0.19],
            [0.35, i ? 3.6 : 0.4, 0.15],
            [0.5, i ? 2.8 : -0.5, 0.15],
            [0.3, i ? 4.4 : -1.2, 0.18],
          ].filter(([, a]) => outward(i, a))
        )
      );
      along(F.tail.p, [
        [0.26, 1.3, 0.17],
        [0.36, 3.2, 0.2],
        [0.44, 0.3, 0.17],
        [0.52, 2, 0.22],
        [0.6, 4.4, 0.18],
        [0.68, 1, 0.21],
        [0.76, 2.9, 0.18],
        [0.84, 0.2, 0.18],
        [0.9, 1.9, 0.15],
        [0.4, 5, 0.16],
        [0.72, 5.4, 0.17],
      ]);
    }
    const toward = st.cam ? st.cam.D : [0, 0, 1];
    // A spot seen edge on would be a bright sliver along the outline, so it fades as it turns away.
    const dotted = (x, y, z, nx, ny, nz, mt, foot) => {
      const face = step01(0.16, 0.42, Math.abs(nx * toward[0] + ny * toward[1] + nz * toward[2]));
      if (face <= 0) return;
      for (const q of marks) {
        const a = x - q[0],
          b = y - q[1],
          e = z - q[2],
          d = a * a + b * b + e * e;
        if (d < 0.12)
          tint(
            mt,
            spotC,
            face * (1 - step01(q[3] - 0.015 - foot, q[3] + 0.015 + foot, Math.sqrt(d)))
          );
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
    const pawC = lin(sp.paw || sp.fur);
    const furBody = mat(sp.fur, {
      ...FUR,
      paint(x, y, z, nx, ny, nz, mt, foot) {
        if (sock) tint(mt, pawC, sock(x, y, z));
        if (sp.spots) dotted(x, y, z, nx, ny, nz, mt, foot);
        if (warm) redden(x, y, z, mt);
        if (!sp.tako) tint(mt, belly, 1 - step01(-0.03 - foot, 0.03 + foot, onBelly(x, y, z)));
      },
    });
    const fur = mat(sp.fur, {
      ...FUR,
      paint:
        sp.spots || warm
          ? (x, y, z, nx, ny, nz, mt, foot) => {
              if (sp.spots) dotted(x, y, z, nx, ny, nz, mt, foot);
              if (warm) redden(x, y, z, mt);
            }
          : null,
    });
    const pad = mat(sp.pad, { soft: 0.42, spec: 0.7, skin: 1 });
    /** Fur that darkens towards a paw. */
    const sleeve = (p, reach) =>
      sp.paw
        ? mat(sp.fur, {
            ...FUR,
            paint(x, y, z, nx, ny, nz, mt) {
              if (warm) redden(x, y, z, mt);
              tint(mt, pawC, 1 - step01(reach * 0.35, reach, hyp(x - p[0], y - p[1], z - p[2])));
            },
          })
        : fur;

    // ── body ──
    // Curls: soft rounds of wool, packed so that no two sit closer than `gap`.
    const pack = (spots, gap) => {
      const grid = new Map(),
        out = [];
      for (const q of spots) {
        const [i, j, k] = [0, 1, 2].map((e) => Math.floor(q[e] / gap));
        let free = true;
        for (let a = -1; a < 2 && free; a++)
          for (let b = -1; b < 2 && free; b++)
            for (let c0 = -1; c0 < 2 && free; c0++)
              for (const o of grid.get(i + a + ',' + (j + b) + ',' + (k + c0)) || [])
                if ((o[0] - q[0]) ** 2 + (o[1] - q[1]) ** 2 + (o[2] - q[2]) ** 2 < gap * gap) {
                  free = false;
                  break;
                }
        if (!free) continue;
        const key = i + ',' + j + ',' + k;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(q);
        out.push(q);
      }
      return out;
    };
    const curls = (mt, spots, gap, r, k) =>
      pack(spots, gap).forEach((q, i) => {
        const e = r * (0.92 + 0.16 * Math.abs(Math.sin(i * 12.9898)));
        m.ellipsoid(frame(WORLD, ...q), mt, [e, e, e], { k });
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
          return [Rig.add(q, out, -sink)];
        })
      );
      curls(mt, mixedUp(laid), gap, r, 0.1);
    };
    const beads3 = (e) => Flat.beads(e.p, 4).map((b) => b[5]);
    const paws = [];
    coat();
    headed();
    const kit = { m, mat, gloss, J, sp, st, c, face, paws, trunk: beads3(F.torso[0]) };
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
    return { m, mats, F, eyes: eyeList };

    /** How far a foot steps forward so that its toes come out from under a round leg. */
    function stride(g) {
      const [a, b, c] = g.limb.p,
        { l, w, h } = sp.foot,
        leg = Array.from({ length: 13 }, (_, i) =>
          a.map(
            (v, j) =>
              (1 - i / 12) ** 2 * v + 2 * (i / 12) * (1 - i / 12) * b[j] + (i / 12) ** 2 * c[j]
          )
        );
      for (let step = 0; step < 1; step += 0.05) {
        const clear = [-1, 0, 1].every((j) => {
          const t = at(g.foot, j * w * 0.52, -h * 0.1, l * (0.56 - Math.abs(j) * 0.05) + step);
          return leg.every((q) => hyp(t[0] - q[0], t[1] - q[1], t[2] - q[2]) - q[3] > w * 0.36);
        });
        if (clear) return step;
      }
      return 1;
    }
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
      if (sp.curl) {
        const b = beads3(F.torso[0]),
          v = unit(Rig.add(b[0], b[1], -1)),
          under = [0.85, 0.6, 0.3].map((t) => [
            ...Rig.add(b[0], v, b[0][3] * t),
            b[0][3] * Math.sqrt(1 - t * t),
          ]);
        onBody.push(...fleece([...under, ...b], 0.02, 0.98, 0.46, 0.34, onBelly));
      }
      const pads = [],
        // Where a heel is drawn up against the body or the tail, the two coats run together.
        trunk = [
          ...beads3(F.torso[0]),
          ...(J.tail && st.wear !== 'cape' ? J.tail.slice(0, 5) : []),
        ],
        beside = (x, y, z) =>
          trunk.reduce((d, b) => Math.min(d, hyp(x - b[0], y - b[1], z - b[2]) - b[3]), 9),
        offTummy = (x, y, z) => (beside(x, y, z) > 0.3 ? 9 : onBelly(x, y, z)),
        // Pads rise out of the skin as they turn to the viewer. Under a planted foot or on a hand seen edge on they
        // would only be a pink rim.
        cushion = (f, r, way) => {
          const n = dir(f, 0, way < 0 ? -1 : 0, way < 0 ? 0 : 1),
            sunk =
              0.3 *
              (1 - step01(0.04, 0.32, n[0] * toward[0] + n[1] * toward[1] + n[2] * toward[2]));
          if (sunk < 0.3) pads.push([[...f.slice(0, 9), ...Rig.add(f.slice(9), n, -sunk)], r]);
        },
        { l, w, h } = sp.foot,
        feet = F.legs.map((g) => {
          const v = dir(g.foot, 0, 0, stride(g)),
            f = [...g.foot.slice(0, 9), ...Rig.add(g.foot.slice(9), v)];
          return { v, f, heel: at(f, 0, 0, -l * 0.22), way: dir(f, 0, 0, l * 0.8) };
        }),
        shank = !sp.paw
          ? fur
          : mat(sp.fur, {
              ...FUR,
              paint(x, y, z, nx, ny, nz, mt) {
                tint(mt, pawC, sock(x, y, z));
              },
            });
      if (sp.paw)
        sock = (x, y, z) => {
          let d = 9;
          for (const { heel: a, way: e } of feet) {
            const t = clamp01(
              ((x - a[0]) * e[0] + (y - a[1]) * e[1] + (z - a[2]) * e[2]) / (l * l * 0.64)
            );
            d = Math.min(d, hyp(x - a[0] - e[0] * t, y - a[1] - e[1] * t, z - a[2] - e[2] * t));
          }
          return d > w + 0.7
            ? 0
            : (1 - step01(w * 0.92, w + 0.7, d)) * step01(0.12, 0.6, beside(x, y, z));
        };
      F.legs.forEach((g, i) => {
        const { v, f } = feet[i];
        bent(g.limb, shank);
        if (sp.curl) onLimbs.push(...fleece(beads3(g.limb), 0.4, 0.92, 0.42, 0.3, offTummy));
        for (const e of g.pad)
          put({ ...e, f: [...e.f.slice(0, 9), ...Rig.add(e.f.slice(9), v)] }, shank);
        cushion(frame(f, 0, -h * 0.82, 0.02 * l), [w * 0.52, 0.16, l * 0.24], -1);
        for (const j of [-1, 0, 1])
          cushion(
            frame(f, j * w * 0.52, -h * 0.76, l * (0.54 - Math.abs(j) * 0.05)),
            [w * 0.19, 0.14, w * 0.22],
            -1
          );
      });
      F.arms.forEach((a, i) => {
        const J0 = J.arms[i],
          s = sleeve(J0.wrist, 1.45);
        paws[i] = s;
        put(a.limb, s);
        if (sp.curl) onLimbs.push(...fleece(beads3(a.limb), 0.2, 0.98, 0.42, 0.3, offTummy));
        for (const e of a.hand) put(e, s);
        if (sp.tako) return;
        const f = J0.hand,
          z = 0.24 * sp.hand,
          h = sp.hand;
        if (J0.kind === 'open') {
          cushion(frame(f, 0.02 * h, 0.42 * h, z), [0.28 * h, 0.25 * h, 0.1], 1);
          for (const [x, y] of [
            [-0.4, 1.12],
            [0.03, 1.27],
            [0.47, 1.1],
            [-J0.d * 0.77, 0.7],
          ])
            cushion(frame(f, x * h, y * h, 0.13 * h), [0.11 * h, 0.13 * h, 0.09], 1);
        } else if (J0.kind === 'paw') {
          cushion(frame(f, 0, 0.4 * h, 0.36 * h), [0.25 * h, 0.23 * h, 0.1], 1);
          for (const x of [-0.27, 0, 0.27])
            cushion(
              frame(f, x * h, (0.86 - Math.abs(x) * 0.28) * h, 0.22 * h),
              [0.1 * h, 0.11 * h, 0.1],
              1
            );
        }
      });
      // A cape covers the tail.
      if (F.tail && st.wear !== 'cape') {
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
      for (const q of F.skirt || []) put(q.p, furBody, 0.42);
      if (F.skirt) {
        m.solid(0);
        for (const q of F.skirt) {
          const b = beads3(q.p);
          for (const [t, r] of [
            [0.56, 0.17],
            [0.66, 0.15],
            [0.75, 0.125],
            [0.83, 0.1],
            [0.9, 0.08],
          ]) {
            const i = Math.round(t * (b.length - 1)),
              v = unit(Rig.add(b[Math.min(b.length - 1, i + 1)], b[Math.max(0, i - 1)], -1)),
              out = unit([Math.sin(q.a * RAD), 0, Math.cos(q.a * RAD)]),
              side = unit(cross(cross(v, out), v)),
              up = Rig.add([0, 0, 0], side, t > 0.7 ? 1 : 0.4),
              n = unit(Rig.add(up, [0, 0, 1], 0.35)),
              o = Rig.add(b[i], n, b[i][3] * 0.93);
            m.ellipsoid(aim(o, v, n), pad, [r, r, r * 0.55]);
          }
        }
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
        strong = st.mood.blush ? 0.95 : sp.tako ? 0.9 : 0.62,
        // On a coat of any colour the blush needs a clean edge, or it turns to mud.
        [b0, b1] = sp.tako ? [0.74, 0.98] : [0.35, 1.05];
      const skinHead = mat(sp.fur, {
        ...FUR,
        paint(x, y, z, nx, ny, nz, mt, foot) {
          const q = into(H, [x, y, z]);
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
            const d = readSheet(s.v, q[0], q[1]) + near * 0.4;
            if (d < e) tint(mt, s.c, wrap * (1 - step01(-e, e, d)));
          }
          const a = Math.abs(q[0]) - bl.x,
            b = q[1] - bl.y;
          if (q[2] > 0)
            tint(mt, blushC, strong * (1 - step01(b0, b1, Math.hypot(a / 0.62, b / 0.36))));
        },
      });
      m.solid(0.5);
      F.skull.forEach((e, i) => put(e, skinHead, i ? 0.55 : 0));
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
      // A smile pushes the cheek up under the eye.
      for (const i of [0, 1]) {
        const low = pick(st.mood.low, i, 0),
          R = sp.eye.r;
        if (low <= 0.02 || low > 0.2) continue;
        const cx = (i ? 1 : -1) * (sp.eye.x + 0.12),
          cy = sp.eye.y - R * (1.6 - low * 1.5);
        m.ellipsoid(face.lay(cx, cy, 0.6, -0.24), skinHead, [R * 1.02, R * 0.66, 0.5], { k: 0.6 });
      }
      const open = !st.hush && Draw.mouthOf(sp, st.mouth).open;
      if (open && !sp.tako) {
        const w = sp.mouth.w / 33,
          deep = Math.max(...flatten(open).map((q) => q[1])) * w * 0.9,
          [, y, z, , b, k] = sp.skull[sp.skull.length - 1];
        if (sp.mouth.y - deep < y - b + 0.2)
          m.ellipsoid(
            frame(H, 0, sp.mouth.y - deep * 0.62, z + k * 0.32),
            skinHead,
            [Math.max(0.6, w * 36), deep * 0.62, k * 0.64],
            { k: 0.42 }
          );
      }
      // The mouth is carved from the last solid made, so ears that melt into the skull come first; ears that
      // hang beside it are solids of their own and come after.
      if (sp.ears.kind !== 'drop') ears(skinHead);
      mouth();
      if (sp.ears.kind === 'drop') ears(skinHead);
      const eyes = [-1, 1].map((d) => {
        const e = sp.eye,
          R = e.r * 1.27 * (st.mood.wide || 1),
          g = face.lay(d * e.x, e.y, 0.62, -R * 0.68);
        return { d, i: d > 0 ? 1 : 0, R, f: g };
      });
      eyeList = eyes;
      nose();
      balls(eyes, skinHead);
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
      const c = sp.cheeks;
      Sculpt.probe(m, (away) => {
        // How far out the side of the head is, at a height and a depth.
        const side = (d, y, z) => {
          let x = 3.6;
          for (let n = 0; n < 12; n++) x -= away(...at(H, d * x, y, z)) * 0.9;
          return x;
        };
        for (const d of [-1, 1])
          for (const [y, dy, len, r] of [
            [0.46, -0.05, 0.78, 0.3],
            [0, -0.2, 0.98, 0.34],
            [-0.44, -0.4, 0.8, 0.31],
          ]) {
            const y0 = c.y + y * c.s,
              x0 = side(d, y0, 0.62),
              x1 = side(d, y0 + dy * 0.4, 0);
            m.tube(
              H,
              skinHead,
              [
                [d * (x0 - 0.2), y0, 0.62, r * 0.8],
                [d * (x1 + 0.1), y0 + dy * 0.45, -0.08, r],
                [d * (x1 + len * 0.86 * c.s), y0 + dy, -0.08 - len * 0.62 * c.s, 0.035],
              ],
              { k: 0.16 }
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
            const pale = mat(sp.light, { ...FUR });
            // Soft locks that grow out of the inner edge and bend down with their own weight.
            for (const [x, v, dx, dy, r] of [
              [-0.62, 0.46, 0.62, 0.14, 0.36],
              [-0.58, 0.12, 0.92, 0.04, 0.44],
              [-0.56, -0.26, 0.98, -0.12, 0.46],
              [-0.5, -0.62, 0.78, -0.2, 0.4],
            ])
              m.tube(
                f,
                pale,
                [
                  [d * x * a, v * b, z * 0.4, r],
                  [d * (x + dx * 0.55) * a, (v + dy * 0.2) * b, z * 0.74, r * 0.84],
                  [d * (x + dx) * a, (v + dy) * b, z * 0.86, r * 0.3],
                ],
                { k: 0.24 }
              );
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
    function balls(eyes, skinHead) {
      const lash = mat(sp.whiskers ? '#14162a' : sp.tako ? sp.pale || sp.line : sp.dark, {
          soft: 0.6,
          spec: 0.35,
        }),
        shut =
          sp.whiskers || sp.spots
            ? mat(sp.whiskers ? '#c9cde6' : '#f4c39c', { soft: 0.6, spec: 0.35, fill: 0.05 })
            : lash,
        cam = st.cam;
      for (const { d, i, R, f } of eyes) {
        const kind = pick(st.mood.eye, i, 'open'),
          closed = kind === 'arc' || kind === 'shut' || kind === 'squeeze' || st.blink >= 0.96,
          line = (pts, r) => {
            m.solid(0);
            m.tube(
              f,
              shut,
              pts.map(([x, y]) => [
                x * R,
                y * R,
                Math.sqrt(Math.max(0.05, 1.06 - x * x - y * y)) * R,
                r,
              ])
            );
          };
        if (closed) {
          m.solid(0.1);
          m.ellipsoid(f, skinHead, [R * 0.99, R * 0.99, R * 0.99]);
          const way = kind === 'arc' ? 1 : -1,
            r = 0.075;
          if (kind === 'squeeze')
            for (const s of [-1, 1])
              line(
                [
                  [d * 0.6, s * 0.42],
                  [d * 0.06, s * 0.21],
                  [-d * 0.46, s * 0.012],
                ],
                r
              );
          else
            line(
              [-1, -0.62, -0.22, 0.22, 0.62, 1].map((t) => [
                t * 0.62,
                (way > 0 ? -0.1 : 0.06) + way * 0.36 * (1 - t * t),
              ]),
              r
            );
          continue;
        }
        const up = Math.max(
            pick(st.mood.up, i, 0),
            st.blink,
            st.mood.wide || kind !== 'open' ? 0 : sp.eye.cat ? 0.024 : 0.045
          ),
          low = pick(st.mood.low, i, 0),
          tilt = pick(st.mood.tilt, i, 0) * d;
        // Lids: a shell of fur over the ball, cut along the edge of the opening.
        // A resting lid sits high, so an open eye looks as round and awake as it does in the flat drawing.
        const cut = (u) => (0.86 - u * 1.72 + 0.1 * Math.max(0, 1 - u / 0.2)) * R;
        let brim = null;
        if (up > 0.02) {
          // An open lid arches over the eye; it flattens as it comes down.
          const y0 = Math.min(0.97, cut(up) / R),
            z0 = Math.sqrt(1 - y0 * y0),
            arch = 52 * Math.max(0, 1 - up / 0.46),
            ca = Math.cos(arch * RAD),
            sa = Math.sin(arch * RAD),
            y = y0 * ca - z0 * sa,
            g = frame(frame(f, 0, 0, 0, tilt * 0.9, 0, 0), 0, 0, 0, 0, 0, -arch);
          m.solid(0.05);
          m.lid(g, skinHead, R + 0.055, 0.05, y * R);
          brim = { g, y: y * R };
          const Q = Math.sqrt(1 - y * y),
            half = Math.min(1.25, 0.85 / Math.max(0.3, Q)),
            pts = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((t) => {
              const e = Math.asin(Math.min(0.96, 0.8 * half)) * t;
              return [
                Math.sin(e) * Q * (R + 0.075),
                y * (R + 0.05),
                Math.cos(e) * Q * (R + 0.075),
                0.026 + 0.042 * (1 - t * t) + (t * d > 0 ? 0.012 : 0),
              ];
            });
          m.solid(0, { fine: 1 });
          m.tube(g, lash, pts);
        }
        if (low > 0.2) {
          m.solid(0.05);
          m.lid(frame(f, 0, 0, 0, 180, 0, 16), skinHead, R + 0.05, 0.045, (0.66 - low * 1.5) * R);
        }
        // The ball. The gaze is set from where the viewer stands, and never slides out of sight.
        const o = at(f, 0, 0, 0),
          axis = dir(f, 0, 0, 1),
          tipUp = cam ? cam.D : [0, 0, 1],
          h = Math.hypot(tipUp[0], tipUp[2]) || 1,
          p = cam ? Math.asin(Math.max(-1, Math.min(1, tipUp[1]))) * 0.55 : 0,
          D = [(tipUp[0] / h) * Math.cos(p), Math.sin(p), (tipUp[2] / h) * Math.cos(p)],
          side = cam ? cam.R : [1, 0, 0],
          U = cross(D, side).map((v) => v * (cam ? cam.m : 1)),
          gx = st.gaze[0] * 0.36,
          gy = st.gaze[1] * 0.34;
        let g = unit([0, 1, 2].map((k) => D[k] + side[k] * gx - U[k] * gy));
        // Part of the way the viewer is, part of the way the head faces.
        g = unit([0, 1, 2].map((k) => g[k] * 0.62 + (axis[k] + dir(f, gx, -gy, 0)[k]) * 0.38));
        const dt = g[0] * axis[0] + g[1] * axis[1] + g[2] * axis[2],
          most = Math.cos(40 * RAD);
        if (dt < most) {
          const s = unit(g.map((v, k) => v - dt * axis[k])),
            z = Math.sin(40 * RAD);
          g = axis.map((v, k) => v * most + s[k] * z);
        }
        const gz = unit(g),
          gxv = unit(cross(dir(f, 0, 1, 0), gz)),
          gyv = cross(gz, gxv),
          lR = cam ? cam.R : [1, 0, 0],
          lU = cam ? cam.U : [0, 1, 0],
          A = sp.eye.cat ? 0 : 0.8 * (sp.eye.big || 0.76) * (st.mood.iris || 1),
          s1 = unit(gz.map((v, k) => v - lR[k] * 0.24 + lU[k] * 0.3)),
          s2 = unit(gz.map((v, k) => v + lR[k] * 0.24 - lU[k] * 0.2)),
          dark = lin('#141726'),
          iris = lin(sp.eye.iris),
          white = [1.3, 1.3, 1.3],
          under = lin(sp.eye.cat ? '#6f8f22' : '#a9b6cc'),
          special = kind === 'heart' || kind === 'star',
          slit = 0.36 * (st.mood.iris || 1);
        const ball = mat(sp.eye.cat ? sp.eye.iris : '#f7f9fb', {
          soft: 0.12,
          spec: 1.25,
          fill: sp.eye.cat ? 0.14 : 0.16,
          paint(x, y, z, nx, ny, nz, mt, foot) {
            if (special) return;
            const l = 1 / hyp(x - o[0], y - o[1], z - o[2]),
              v = [(x - o[0]) * l, (y - o[1]) * l, (z - o[2]) * l],
              a = v[0] * gxv[0] + v[1] * gxv[1] + v[2] * gxv[2],
              b = v[0] * gyv[0] + v[1] * gyv[1] + v[2] * gyv[2],
              e = foot / R + 0.012;
            // The lid leaves soft shade on the top of the ball.
            if (brim)
              tint(
                mt,
                under,
                0.85 * (1 - step01(-0.05, 0.46, (brim.y - into(brim.g, [x, y, z])[1]) / R))
              );
            if (sp.eye.cat) {
              tint(mt, lin('#8fae2e'), 0.7 * step01(0.1, 0.75, b));
              const q = Math.hypot(a / (slit * 0.62), b / 0.62) - 1;
              tint(mt, dark, 1 - step01(-e * 4, e * 4, q));
            } else {
              const q = Math.hypot(a, b);
              if (q < A + 0.1) {
                tint(mt, dark, 1 - step01(A - e, A + e, q));
                const w = Math.hypot(a / (A * 0.86), (b + A * 0.12) / (A * 0.86));
                tint(mt, iris, 0.95 * step01(A * 0.16, A * 0.62, -b) * (1 - step01(0.88, 1, w)));
              }
            }
            for (const [s, r] of [
              [s1, 0.17],
              [s2, 0.075],
            ]) {
              const t = 2 * Math.asin(Math.min(1, hyp(v[0] - s[0], v[1] - s[1], v[2] - s[2]) / 2));
              tint(mt, white, 1 - step01(r - e, r + e, t));
            }
          },
        });
        m.solid(0);
        m.ellipsoid(f, ball, [R, R, R]);
        if (special) {
          const y = unit(cross(gz, gxv)),
            board = [...gxv, ...y, ...gz, ...o.map((v, k) => v + gz[k] * (R - 0.05))];
          m.solid(0);
          const s = R * (kind === 'heart' ? 0.021 : 0.022);
          m.extrude(
            board,
            mat(kind === 'heart' ? '#d92f55' : '#ffb02e', { soft: 0.12, spec: 1.4 }),
            flatten(
              kind === 'heart'
                ? 'M0 22C-48-7-14-37 0-16C14-37 48-7 0 22Z'
                : 'M0-30Q4-4 26 0Q4 3 0 30Q-4 4-26 0Q-4-4 0-30Z',
              kind === 'heart' ? 16 : 9
            ).map(([x, v]) => [x * s, -v * s]),
            0.16,
            0.08,
            { dome: 0.08 }
          );
        }
      }
    }
    /** One brow, as points along its line in the head's own space. */
    function browLine(i) {
      const d = i ? 1 : -1,
        [lift, bt] = browOf(st.mood.brow, i),
        y0 = sp.eye.y + sp.brow + 0.07 + lift * 0.62,
        a = bt * d * RAD;
      return [-1, -0.5, 0, 0.5, 1].map((t) => {
        const x = t * 0.34,
          y = 0.1 * (1 - t * t) - 0.04,
          u = d * sp.eye.x + x * Math.cos(a) - y * Math.sin(a),
          v = y0 + x * Math.sin(a) + y * Math.cos(a);
        return [u, v, face.z(u, v) + 0.03, 0.04 + 0.046 * (1 - t * t)];
      });
    }
    function brows() {
      const b = mat(sp.whiskers ? '#a3a8cf' : sp.pale || sp.dark, { soft: 0.6, spec: 0.35 });
      for (const i of [0, 1]) {
        m.solid(0);
        m.tube(H, b, browLine(i));
      }
    }
    /** Two happy tears, squeezed out at the outer corners of the eyes. */
    function tears() {
      const skin = mat('#6cbcf0', { soft: 0.1, spec: 1.5, fill: 0.16 });
      for (const d of [-1, 1]) {
        const x = d * (sp.eye.x + sp.eye.r * 0.98),
          y = sp.eye.y - sp.eye.r * 0.3,
          g = frame(face.lay(x, y, 0.75), 0, 0, 0.08, d * 34),
          s = sp.eye.r;
        m.solid(0);
        m.ellipsoid(frame(g, 0, -s * 0.18, 0), skin, [s * 0.26, s * 0.27, s * 0.2]);
        m.tube(
          g,
          skin,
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
        lipC = sp.lip || (sp.mouth.cat ? sp.pale : '#3a2028');
      const inside = mat('#5a2032', {
          soft: 0.75,
          spec: 0.2,
          paint(x, y, z, nx, ny, nz, mt) {
            const q = into(f, [x, y, z]);
            tint(mt, lin('#33101d'), step01(0.05, 0.8, -q[2]));
          },
        }),
        groove = mat(lipC, { soft: 0.8, spec: 0.15, fill: lipC === '#3a2028' ? 0 : 0.4 }),
        f = face.lay(0, my, 0.4);
      // Everything here is carved from the head, which was the last solid made.
      const on = (x, y, lift = 0) => [x, my + y, face.z(x, my + y) + lift];
      const carve = (pts, r, k = 0.05) =>
        m.tube(
          H,
          groove,
          pts.map(([x, y, e]) => [...on(x, y), e ?? r]),
          { cut: true, k }
        );
      if (sp.mouth.cat)
        carve(
          [
            [0, 0.36],
            [0, 0.24],
            [0, M.open ? 0.1 : -(M.top || 0) * w],
          ],
          0.05
        );
      else if (sp.nose.kind === 'button')
        carve(
          [
            [0, sp.nose.y - sp.nose.h * 0.7 - my],
            [0, 0.16],
            [0, M.open ? 0.1 : 0],
          ],
          0.048
        );
      if (M.open) {
        const deep = Math.max(...flatten(M.open).map((q) => q[1])) * w,
          [, cy0, cz0, , cb, cc] = sp.skull[sp.skull.length - 1],
          room = my - (cy0 - cb) - 0.12,
          // A wide laugh drops the jaw; the mouth itself gives a little too.
          v = w * Math.max(0.86, Math.min(1, room / deep)),
          P0 = flatten(M.open).map(([x, y]) => [x * w, -y * v]),
          cy = (Math.max(...P0.map((q) => q[1])) + Math.min(...P0.map((q) => q[1]))) / 2;
        m.extrude(
          frame(f, 0, cy, 0.45),
          inside,
          P0.map(([x, y]) => [x, y - cy]),
          1.25,
          0.05,
          { cut: true, k: 0.07 }
        );
        if (M.tongue) {
          const [tx, ty, a, b] = M.tongue;
          m.solid(0);
          const low = -Math.min(...P0.map((q) => q[1])),
            tall = b * w * 0.88;
          m.ellipsoid(
            frame(f, tx * w, -Math.min(ty * v, low - tall * 0.96), -0.68, 0, 0, -8),
            mat('#ec7d86', { soft: 0.32, spec: 0.9, skin: 1, fill: 0.06 }),
            [a * w * 1.05, tall, 0.46]
          );
        }
        if (M.teeth) {
          const t = flatten(M.teeth)
              .map(([x, y]) => [x * w * 1.06, -y * v])
              .map(([x, y]) => [x, y > -0.02 * w * 50 ? y + 0.2 : y]),
            ty = (Math.max(...t.map((q) => q[1])) + Math.min(...t.map((q) => q[1]))) / 2,
            wide = Math.max(...t.map((q) => q[0])),
            // The row of teeth curves back as far as the lips do.
            back = Math.max(0.12, Math.min(0.9, face.z(0, my) - face.z(wide, my) + 0.06));
          m.solid(0);
          m.extrude(
            frame(f, 0, ty, -0.2 - back),
            mat('#fffdf8', { soft: 0.25, spec: 0.9, fill: 0.3 }),
            t.map(([x, y]) => [x, y - ty]),
            back + 0.06,
            0.05,
            { dome: back }
          );
        }
      } else {
        const pts = flatten(M.line, 5).map(([x, y]) => [x * w, -y * w]);
        carve(pts, 0.062);
        if (M.out) {
          m.solid(0);
          m.tube(H, mat('#ec7d86', { soft: 0.32, spec: 0.9, skin: 1 }), [
            [...on(0.02, -0.02, -0.2), 0.2],
            [...on(0.03, -0.16, 0.1), 0.23],
            [...on(0.04, -0.42, 0.14), 0.24],
            [...on(0.04, -0.62, 0.08), 0.2],
          ]);
        }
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
      solid = m.solid,
      rod = (f0, h, a, b, r = 0.05) => m.cone(f0, t.last, h, a, b, r);
    const Q = {
      lollipop() {
        const g = frame(f, 0, 1.88, 0),
          on = lin(c.on);
        solid(0);
        t.last = gloss('#fffaf0');
        rod(frame(f, 0, 0.0, 0), 1.3, 0.085, 0.085, 0.04);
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
        const k = frame(f, d * 1.36, 0.05, 0),
          main = gloss(c.brand);
        solid(0.05);
        m.cone(k, main, 0.94, 0.62, 0.92, 0.12);
        m.cone(frame(k, 0, 0.42, 0), main, 0.7, 0.56, 0.85, 0.05, { cut: true, k: 0.05 });
        m.tube(
          k,
          main,
          [
            [-d * 0.78, 0.5, 0, 0.12],
            [-d * 1.42, 0.62, 0, 0.13],
            [-d * 1.46, -0.42, 0, 0.13],
            [-d * 0.66, -0.42, 0, 0.12],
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
        // Behind the hand, so that nothing of the hand comes through the case.
        const k = frame(f, 0, 0.8, -0.58, 0, 0, 0),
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
        const g = frame(f, 0, 1.5, 0);
        solid(0);
        m.cone(frame(f, 0, -0.35, 0), gloss(c.deep), 0.85, 0.2, 0.17, 0.12);
        solid(0.05);
        m.ring(g, gloss(c.brand), 1.0, 0.16);
        m.cone(frame(f, 0, 0.42, 0), gloss(c.brand), 0.16, 0.21, 0.21, 0.05);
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
          cy = 0.96;
        solid(0.04);
        m.tube(f, mat('#7a5a43', { soft: 0.7 }), [
          [0, -1.15, 0, 0.09],
          [-0.08, 0.2, 0, 0.09],
          [0.06, 1.3, 0, 0.075],
          [0.03, 2.3, 0, 0.05],
        ]);
        for (const [i, [x, y, r, k, turn]] of [
          [0, 0.7, -58, 0.92, 24],
          [0.03, 1.1, 52, 0.95, -20],
          [0.06, 1.62, -34, 0.92, -26],
          [0.07, 1.88, 26, 0.98, 18],
        ].entries()) {
          const g = frame(
              frame(f, x, y, i % 2 ? 0.06 : -0.04, -r),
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
          const o = frame(f, x, y, z);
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
          k = frame(f, 0, 1.18, 0);
        solid(0.1);
        m.cone(frame(f, 0, 0, 0), gold, 0.72, 0.22, 0.15, 0.05);
        m.cone(frame(f, 0, -0.68, 0), gold, 0.12, 0.54, 0.42, 0.05);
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
        m.cone(frame(f, 0, -0.98, 0), gloss('#1b2036'), 0.2, 0.66, 0.58, 0.06);
        solid(0);
        m.extrude(
          frame(k, 0, 0.38, 0.78, 0, 0, -12),
          gloss('#fffdfa'),
          sparkShape(0.4),
          0.08,
          0.04,
          { dome: 0.05 }
        );
      },
      megaphone() {
        const o = at(f, 0, 1.02, 0),
          g = aim(o, unit(dir(WORLD, d * 0.86, 0.2, 0.5)), [0, 1, 0]),
          main = gloss(c.brand);
        solid(0.05);
        m.cone(frame(f, 0, 0.15, 0), gloss(c.deep), 0.72, 0.17, 0.17, 0.08);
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
    if (st.prop === 'laptop') return;
    // Fingers over the near edge.
    const deep = { book: 0.3, heart: 0.42, gift: 1.1, sign: 0.2 }[st.prop] || 0.2,
      yaw = st.prop === 'book' ? 17 : 0,
      e = { book: 1.98, heart: 1.42, gift: 1.44, sign: 2.62 }[st.prop] || J.span;
    for (const [i, d] of [-1, 1].entries()) {
      const g = yaw ? frame(f, 0, 0.1, 0.12, 0, d * yaw, 0) : f,
        z = st.prop === 'book' ? 0.12 : deep,
        w = into(g, at(J.arms[i].hand, 0, 0.42 * t.sp.hand, 0));
      m.solid(0.1);
      for (const y of [-0.34, 0, 0.34])
        m.tube(
          g,
          t.paws[i],
          [
            [w[0], w[1] * 0.6 + y * 0.8, Math.min(w[2], z - 0.3), 0.2],
            [d * (e + 0.16), y - 0.05, z - 0.12, 0.19],
            [d * (e - 0.12), y - 0.05, z + 0.12, 0.17],
            [d * (e - 0.38), y - 0.05, z + 0.12, 0.155],
          ],
          { k: 0.07 }
        );
    }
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
        // The microphone follows the cheek round from the cup, always clear of the skin.
        const from = [0, -0.3, 0],
          tip = [-0.95, sp.mouth.y - 0.42],
          end = Sculpt.unit([tip[0], tip[1] + 0.3, t.face.z(...tip)]),
          go = Sculpt.unit([-1, -0.12, 0.12]),
          arm = [];
        for (let i = 0; i <= 8; i++) {
          const k = i / 8,
            v = Sculpt.unit([0, 1, 2].map((j) => go[j] * (1 - k) + end[j] * k));
          arm.push([
            ...out(sp, from, [v[0], v[1] - 0.16 * Math.sin(Math.PI * k), v[2]], 0.34),
            0.085,
          ]);
        }
        solid(0.03);
        m.tube(H, gloss(c.lit), arm);
        solid(0);
        m.ellipsoid(frame(H, ...arm[8].slice(0, 3), 0, 18, 0), main, [0.32, 0.22, 0.22]);
      }
    }
    // Round the neck, as low as it takes to show under the chin.
    const r = sp.rn * 1.13,
      C = J.chest,
      neckY = -0.12,
      trunk = t.trunk.map((b) => [...into(C, b), b[3]]);
    /** How far forward the chest comes at x, y in its own frame. */
    const front = (x, y) =>
      trunk.reduce((z, b) => {
        const q = b[3] ** 2 - (x - b[0]) ** 2 - (y - b[1]) ** 2;
        return q > 0 ? Math.max(z, b[2] + Math.sqrt(q)) : z;
      }, sp.rn * 0.8);
    const girth = front(0, neckY);
    const ringAt = (y, R, thick, col, o = {}, tall = 1) => {
      solid(o.k || 0);
      m.ring(frame(C, 0, y + (o.y ?? 0.1), 0.04, 0, 0, o.tip || 98), col, R, thick, {
        squash: tall,
      });
    };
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
        tailC = mat(c.brand, {
          soft: 0.85,
          spec: 0.25,
          fill: 0.06,
          paint(x, y, z, nx, ny, nz, mt, foot) {
            const p = into(C, [x, y, z]);
            Clay.tint(mt, lin(c.on), 1 - Sculpt.step01(0.09, 0.1 + foot, Math.abs(p[1] + 1.36)));
            Clay.tint(mt, lin(c.on), 1 - Sculpt.step01(0.09, 0.1 + foot, Math.abs(p[1] + 1.7)));
          },
        });
      ringAt(neckY, girth - 0.02, 0.4, knit, {}, 1.15);
      const x = girth * 0.5,
        z = (y, o = 0.2) => front(x, y) + o;
      solid(0.16);
      for (const e of [-0.2, 0.2])
        m.tube(C, tailC, [
          [x + e * 0.6, neckY - 0.1, z(neckY, 0.3), 0.24],
          [x + e, -0.75, z(-0.75, 0.26), 0.27],
          [x + 0.06 + e * 1.15, -1.4, z(-1.4), 0.28],
          [x + 0.08 + e * 1.2, -1.95, z(-1.95), 0.26],
        ]);
      const fringe = mat(c.on, { soft: 0.8, spec: 0.25 });
      for (const e of [-0.36, -0.12, 0.12, 0.36]) {
        solid(0);
        m.tube(C, fringe, [
          [x + 0.08 + e, -2.05, z(-2.0), 0.08],
          [x + 0.08 + e * 1.06, -2.25, z(-2.2), 0.08],
          [x + 0.08 + e * 1.1, -2.48, z(-2.4), 0.05],
        ]);
      }
      solid(0);
      m.ellipsoid(frame(C, x, neckY - 0.12, z(neckY, 0.34)), knit, [0.42, 0.44, 0.34]);
    }
    if (w === 'bandana') {
      const cloth = mat(c.brand, {
        soft: 0.75,
        spec: 0.35,
        fill: 0.06,
        paint(x, y, z, nx, ny, nz, mt, foot) {
          const p = into(C, [x, y, z]),
            u = p[0] / 0.62 + (Math.round(p[1] / 0.42) % 2 ? 0.5 : 0),
            v = p[1] / 0.42,
            e = Math.hypot((u - Math.round(u)) * 0.62, (v - Math.round(v)) * 0.42);
          Clay.tint(mt, lin(c.on), 1 - Sculpt.step01(0.095 - foot, 0.095 + foot, e));
        },
      });
      ringAt(neckY, girth - 0.04, 0.25, cloth, { k: 0.14 }, 1.2);
      // The cloth drapes over the chest in a few overlapping folds.
      const g = girth;
      for (const [x0, x1, y1] of [
        [-0.82, -0.52, -0.62],
        [-0.5, -0.3, -1.05],
        [-0.17, -0.03, -1.42],
        [0.17, 0.03, -1.42],
        [0.5, 0.32, -1.05],
        [0.82, 0.54, -0.62],
      ]) {
        const a = [x0 * g * 0.86, neckY - 0.1],
          e = [x1 * g * 0.9, y1],
          h = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2];
        m.tube(
          C,
          cloth,
          [
            [...a, front(...a) - 0.06, 0.22],
            [...h, front(...h) - 0.02, 0.24],
            [...e, front(...e) + 0.0, 0.14],
          ],
          { k: 0.26 }
        );
      }
    }
    if (w === 'bow-tie') {
      const f = frame(C, 0, -0.42, front(0, -0.42) + 0.14, 0, 0, -4),
        silk = gloss(c.brand, { soft: 0.4 });
      solid(0.06);
      for (const d of [-1, 1])
        m.extrude(
          frame(f, d * 0.6, 0, 0, 0, d * 10, 0),
          silk,
          outline('M-34-12C-8-38 24-40 30-28C36-8 36 12 30 30C22 42-8 38-34 14Z'),
          0.24,
          0.16,
          { dome: 0.02 }
        );
      solid(0);
      m.box(frame(f, 0, 0.02, 0.06), gloss(c.deep, { soft: 0.4 }), [0.24, 0.3, 0.28], 0.16);
    }
    if (w === 'cape') {
      const cloth = mat(c.brand, { soft: 0.6, spec: 0.5, fill: 0.05 }),
        fly = J.P.air || J.P.ears === 'fly' ? 1 : 0,
        ground = J.P.air || 0,
        low = C[10] - ground - (J.P.sit ? 0.45 : 0.62),
        back = Rig.add([0, 0, 0], dir(C, 0, 0, 1), -1),
        side = dir(C, 1, 0, 0),
        wide = Math.max(r * 2.3, sp.rp + 1.05),
        n = 23;
      // The collar dips at the front, where the clasp is.
      const dip = neckY - 0.42,
        chest = front(0, dip),
        across = Math.hypot(chest, 0.62);
      ringAt(
        neckY,
        across - 0.02,
        0.2,
        cloth,
        { k: 0.1, y: 0.2, tip: 90 + Math.atan2(0.62, chest) / RAD },
        1.2
      );
      solid(0.3);
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * 2 - 1,
          fold = 0.17 * Math.sin(i * 1.45),
          p = (x, y, z) =>
            [0, 1, 2].map((q) => C[9 + q] + side[q] * x + back[q] * z + (q === 1 ? y : 0)),
          a = p(u * r * 1.05, 0.28 - 0.18 * u * u, sp.rc * (0.96 - 0.5 * u * u)),
          // In the wind the far side streams out and lifts.
          v = (fly * (1 + u)) / 2,
          b = p(
            u * Math.max(r * 1.75, sp.rp * 0.94) + v * 1.1,
            -low * (0.42 - 0.06 * v),
            sp.rb * 0.98 + 0.3 + fold - 0.4 * u * u + fly * 0.2
          ),
          e = p(
            u * wide + fly * 0.5 + v * 3.1,
            -low * (0.95 - 0.34 * v - 0.1 * v * v),
            sp.rb + 0.4 + fold * 1.7 - 0.5 * u * u + v * 0.5
          );
        m.tube(WORLD, cloth, [
          [...a, 0.19],
          [...b, 0.23],
          [...e, 0.24],
        ]);
      }
      solid(0);
      m.ellipsoid(
        frame(C, 0, dip, chest + 0.2),
        mat('#ffcb57', { soft: 0.15, spec: 1.6 }),
        [0.25, 0.25, 0.14]
      );
    }
  }

  /** Marks stand on a board that faces the viewer, about the middle of the head. */
  function marks(t, items) {
    const { m, st, J, sp, mat, gloss } = t,
      AIR = { fine: 1 }, // marks throw no shadow on the face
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
  return { held, both, wear, marks };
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
            )
          )
        : '') +
      '</svg>'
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
    const lay = place(
      fig,
      { framing: st.framing, words: q.words, kind: q.kind, flip: st.flip },
      W,
      H
    );
    // A drawing that moves says how long one loop is, so a film or a GIF ends where it began.
    return sheet({
      ...q,
      lay,
      art,
      attrs: m.mode === 'still' ? '' : ' data-clip-ms="' + Math.round(st.loop * 1000) + '"',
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
    const C = Draw.colours(sp, sp.paw ? 'paw' : 'fur', dark),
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

  /** Everything about a picture except its pixels. */
  function scene(sp, st, q) {
    const { W, H, c } = q,
      cam = Studio.camera({ yaw: st.orbit, pitch: st.elevation, flip: st.flip, at: [0, 6, 0] }),
      J = Page.solve(sp, st, (p) => {
        const q = cam.see(p);
        return [400 + S * q[0], MID - S * q[1]];
      }),
      { m, mats, F, eyes, ink } = Clay.build(J, { ...st, cam }, c);
    let g = Sculpt.compile(m),
      mask = Studio.mask(g, m, cam);
    const X = (x) => 400 + S * x,
      Y = (y) => MID - S * y,
      box = (b) => [X(b.x0), Y(b.y1), X(b.x1), Y(b.y0)],
      hb = reach([...F.skull, ...F.ears.flatMap((e) => e.p)], cam),
      h = cam.see(J.head.slice(9)),
      fig = {
        box: box(mask.box),
        head: [X(h[0]), Y(h[1])],
        ...Page.holds(sp, J, st, (p) => {
          const q = cam.see(p);
          return [X(q[0]), Y(q[1])];
        }),
        headBox: [X(hb[0]), Y(hb[3]), X(hb[2]), Y(hb[1])],
        tall: Page.tall(sp),
        look: st.gaze[0] + Math.sin((st.orbit * Math.PI) / 180) * 1.2,
        upper: (y) => {
          const b = mask.within(-1e9, 1e9, (MID - y) / S, 1e9);
          return [X(b.x0), Y(b.y1), X(b.x1)];
        },
      };
    if (st.shadow && cam.D[1] > 0) fig.box = Page.join(fig.box, box(Studio.under(m, cam)));
    if (st.framing === 'peek' && st.edge.some(Boolean)) {
      // Fingers over the edge of the picture, on a board that faces the viewer.
      const y = (MID - fig.ledge) / S - h[1],
        s = sp.hand || 0.9,
        w = s * 0.4,
        board = [...cam.R, ...cam.U, ...cam.D, ...J.head.slice(9)],
        n = mats.push({ c: Studio.lin(sp.paw || sp.fur), soft: 0.55, spec: 0.6, skin: 1 }) - 1,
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
      g = Sculpt.compile(m);
      mask = Studio.mask(g, m, cam);
    }
    const lay = Page.place(
      fig,
      { framing: st.framing, words: q.words, kind: q.kind, flip: st.flip },
      W,
      H
    );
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
        g,
        m,
        mats,
        cam,
        lay,
        win,
        whole,
        spot,
        one,
        ink,
        hold: handles(sp, st, J, F, eyes),
        board: st.prop === 'sign' ? sign(J, cam, st) : null,
      };
    return out;
  }

  /** Where the canvas may take hold of the animal. Laid out unmirrored; the mirror is put round them. */
  function handles(sp, st, J, F, eyes) {
    const cam = Studio.camera({ yaw: st.orbit, pitch: st.elevation, at: [0, 6, 0] }),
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

  /** The drawing round a finished picture. */
  function draw(q, shot) {
    const { scene: s, url } = shot,
      { x, y, w, h } = s.spot,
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
          : '') + s.hold;
    return Page.sheet({
      ...q,
      lay: s.lay,
      under,
      art,
      attrs:
        ' data-pose-live="" data-pose-orbit="orbit elevation ' + (q.flip ? '-' : '') + '0.45 0.35"',
    });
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
  return { scene, draw, pngNow, pngSmall, dataUrl };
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

/** The 3D picture for these inputs, or null when something newer has taken over. */
async function picture(key, q, sp, st, waits, limit, report) {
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
    now.shot = shoot(now, q, sp, st, waits, limit);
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
async function shoot(now, q, sp, st, waits, limit) {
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
        light: 'studio',
        ink: '#1b2036',
        whole: scene.whole,
        ...more,
      });
  let since = clock(),
    slice = SLICE;
  const alive = async () => {
    if (stale()) return false;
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
  if (now.show || limit) {
    const t = clock(),
      img = await paint(Math.min(1, Math.sqrt(24000 / area)), { draft: true });
    whole = (clock() - t) * 27;
    if (now.show) show(img, { ready: true });
    if (!waits) await breathe(REST);
    if (stale()) return null;
    if (limit) size = fits();
  }
  if (now.show && !limit && times * side > 760) {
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
  return { scene, url, soft: img.width < 0.95 * Math.min(1, times) * spot.w };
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
  const key = JSON.stringify([
    v.animal,
    hid,
    { ...st, P: 0, motion: 0 },
    brand,
    on,
    clay && [v.orbit, v.elevation],
  ]);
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
    title:
      (NAMES[v.animal] || NAMES.koala) +
      ', ' +
      st.pose.replace(/-/g, ' ') +
      (words ? ' - ' + words : ''),
  };
  const sp = base.tako ? Draw.inBrand(base, coat) : base;
  if (!clay) {
    asked++;
    job = null;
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
    patch = (shot) => ({
      inputNotices: waits && shot.soft ? { medium: SOFT } : {},
      drawing: Stage.draw(q, shot),
    }),
    // What the pixels depend on. A new backdrop behind, or a change of words that leaves the layout alone, uses the same ones.
    shot = await picture(
      JSON.stringify([key, q.W, q.H, words && [words, q.kind]]),
      q,
      sp,
      st,
      waits,
      limit,
      ctx.report ? (s, more) => ctx.report(patch(s), more) : null
    );
  return shot ? patch(shot) : null;
}
function onInit(ctx) {
  return draw(ctx, true);
}
function onInput(ctx) {
  return draw(ctx, false);
}
