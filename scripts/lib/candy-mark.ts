// SPDX-License-Identifier: MPL-2.0
// Production geometry derived from Andy's signed icon-primary.svg. Keep the
// signed originals intact: these derived paths have their own provenance.
export const centre = 142.875;
export const radii = [134.875, 80.325, 39.525] as const;
const round = (n: number) => Number(n.toFixed(5));
function point(r: number, degrees: number) {
  const a = (degrees * Math.PI) / 180;
  return [round(centre + r * Math.cos(a)), round(centre + r * Math.sin(a))].join(' ');
}

// One blade repeated at exact quarter turns. The end caps sit on the
// neighbouring circles, so their projected widths stay fixed in motion.
function stripes(outer: number, inner: number, bend: number, phase: number, twist: number) {
  const pieces = [];
  for (let i = 0; i < 4; i++) {
    const a = phase + 90 * i;
    const b = a - twist;
    pieces.push(
      `M${point(outer, a)}A${bend} ${bend} 0 0 0 ${point(inner, b)}A${inner} ${inner} 0 0 1 ${point(inner, b + 45)}A${bend} ${bend} 0 0 1 ${point(outer, a + 45)}A${outer} ${outer} 0 0 0 ${point(outer, a)}Z`
    );
  }
  return pieces.join('');
}

// A pair of equal, round-ended sugar strands. One is the exact half-turn
// of the other, so even their negative spaces balance around the spindle.
// Offset the spiral along its normal to keep the strand width constant.
function curl(radius: number, count = 8) {
  const rate = (295 * Math.PI) / 180;
  const half = Math.PI / (4 * rate);
  const tip = half + 0.087;
  const cap = round(half * radius);
  function arm(phase: number) {
    function edge(r: number, side: number) {
      const a = phase + (r - 1) * rate;
      const normal = a - Math.atan2(1, rate * r);
      return [
        r * Math.cos(a) + side * half * Math.cos(normal),
        r * Math.sin(a) + side * half * Math.sin(normal),
      ] as const;
    }
    // Trim each offset independently where it meets the rim.
    function rim(side: number) {
      let lo = tip,
        hi = 1 + half;
      for (let i = 0; i < 26; i++) {
        const m = (lo + hi) / 2;
        if (Math.hypot(...edge(m, side)) < 1) lo = m;
        else hi = m;
      }
      return lo;
    }
    const xy = (x: number, y: number) =>
      round(centre + radius * x) + ' ' + round(centre + radius * y);
    // Cubic Hermite interpolation. Both offsets share the centreline tangent.
    function segment(start: number, end: number, side: number) {
      const step = (end - start) / count;
      function at(r: number, handle = 0) {
        const [x, y] = edge(r, side);
        const a = phase + (r - 1) * rate;
        const speed = Math.hypot(1, r * rate);
        const angle = a + Math.atan(r * rate);
        const length = handle * (speed + side * half * rate * (1 + 1 / (speed * speed)));
        return xy(x + length * Math.cos(angle), y + length * Math.sin(angle));
      }
      let d = '';
      for (let i = 0; i < count; i++) {
        const a = start + i * step,
          b = a + step;
        d += 'C' + at(a, step / 3) + ' ' + at(b, -step / 3) + ' ' + at(b);
      }
      return d;
    }
    const outer = rim(1);
    const start = xy(...edge(outer, 1));
    return (
      'M' +
      start +
      segment(outer, tip, 1) +
      'A' +
      [cap, cap, 0, 0, 0, xy(...edge(tip, -1))].join(' ') +
      segment(tip, rim(-1), -1) +
      'A' +
      [radius, radius, 0, 0, 0, start].join(' ') +
      'Z'
    );
  }
  const angle = (-85 * Math.PI) / 180;
  return arm(angle) + arm(angle + Math.PI);
}
export const ribbons = [
  stripes(radii[0], radii[1], 119.34, -104.5, 98),
  stripes(radii[1], radii[2], 57.95, 27.5, 82),
  curl(radii[2]),
];

export type CandyLook = { stripe: string; base: string; reverse?: boolean };
export const light = { stripe: '#008657', base: '#fffefa' };
export const dark = { stripe: '#50c369', base: '#033633', reverse: true };
// Work in HSL below the midpoint. Give the shadow more colour and avoid
// crushing saturated leads that have no saturation left to add.
export function inkShadow(lead: string) {
  const values = lead
    .slice(1)
    .match(/../g)!
    .map((c) => Number.parseInt(c, 16));
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const mid = (hi + lo) / 2;
  const saturation =
    mid === 0 || mid === 255 ? 0 : Math.min(1, (1.55 * (hi - lo)) / (2 * Math.min(mid, 255 - mid)));
  const l = mid * 0.47;
  return (
    '#' +
    values
      .map((v) =>
        Math.round(l * (1 + saturation * ((2 * (v - mid)) / (hi - lo || 1))))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}
const C = centre;

// The lights stay in screen space. Only the pigmented paths move. The radial
// roll-off and the narrow glints describe a round cross section on each turn.
// A coloured screen reflection lifts the illuminated channels towards their
// peak without washing out the pigment or staining the cream.
export function glint(stripe: string) {
  const channels = stripe
    .slice(1)
    .match(/../g)!
    .map((v) => Number.parseInt(v, 16));
  const low = Math.min(...channels),
    span = Math.max(...channels) - low;
  if (!span) return '#eeeeee';
  return (
    '#' +
    channels
      .map((v) =>
        Math.round(120 + 135 * ((v - low) / span))
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}
export function candyMark(
  look: CandyLook = light,
  edition: 'screen' | 'design' | 'mask' = 'screen'
) {
  const glossMask = edition === 'mask';
  const strands = edition === 'design' ? [ribbons[0], ribbons[1], curl(radii[2], 6)] : ribbons;
  const { stripe, base, reverse } = look;
  const defs: string[] = [];
  const layers: string[] = [];
  const stops = (values: [number, string, number][]) =>
    values
      .map(
        ([at, color, opacity]) =>
          `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`
      )
      .join('');
  function shade(id: string, values: [number, string, number][], attrs = '') {
    defs.push(`<radialGradient id="${id}" ${attrs}>${stops(values)}</radialGradient>`);
    return `url(#${id})`;
  }
  function disk(r: number, fill: string) {
    return `<circle cx="${C}" cy="${C}" r="${r}" fill="${fill}"/>`;
  }
  // Wrap a softbox reflection around the roll. Start with an ellipse in
  // angle/radius space. Convert its tangents as well as the points so the
  // ends turn smoothly, even on the small, steep centre dome.
  function reflection(
    r: number,
    angle: number,
    span: number,
    width: number,
    fill: string,
    opacity: number
  ) {
    const step = Math.PI / 4;
    const handle = (4 / 3) * Math.tan(step / 4);
    function at(t: number, h = 0) {
      const a = ((angle + span * Math.cos(t)) * Math.PI) / 180;
      const distance = r + width * Math.sin(t);
      const radial = distance + h * width * Math.cos(t);
      const tangent = ((-h * distance * span * Math.PI) / 180) * Math.sin(t);
      const px = centre + radial * Math.cos(a) - tangent * Math.sin(a);
      const py = centre + radial * Math.sin(a) + tangent * Math.cos(a);
      return px.toFixed(3) + ' ' + py.toFixed(3);
    }
    let d = 'M' + at(0);
    for (let i = 0; i < 8; i++) {
      const a = i * step,
        b = a + step;
      d += 'C' + at(a, handle) + ' ' + at(b, -handle) + ' ' + at(b);
    }
    return `<path d="${d}Z" fill="${fill}" fill-opacity="${opacity}"/>`;
  }
  const shadow = inkShadow(reverse ? base : stripe),
    spark = glossMask ? '#ffffff' : glint(stripe);
  for (const [i, r] of radii.entries()) {
    const tag = ['outer', 'mid', 'inner'][i];
    const thickness = r - (radii[i + 1] ?? 0);
    const t = thickness / r;
    if (!glossMask) {
      layers.push(
        disk(
          edition === 'design'
            ? Math.min(centre, round(r + thickness * 0.22))
            : round(r + thickness * 0.22),
          shade('shade' + i, [
            [0, shadow, 0.75],
            [0.87, shadow, i ? 0.52 : 0.17],
            [0.93, shadow, i ? 0.31 : 0.035],
            [1, shadow, 0],
          ])
        )
      );
      layers.push(disk(r, base));
      layers.push(
        `<g class="lolly-${tag}"><path d="${strands[i]}" fill="${stripe}" style="mix-blend-mode:${reverse ? 'screen' : 'multiply'}"/></g>`
      );
      const edges: [number, string, number][] =
        i < 2
          ? [
              [0, shadow, 0.65],
              [round(1 - t), shadow, 0.62],
              [round(1 - 0.87 * t), shadow, 0.15],
              [round(1 - 0.67 * t), shadow, 0],
            ]
          : [[0, shadow, 0]];
      layers.push(
        disk(
          r,
          shade('roll' + i, [
            ...edges,
            [round(1 - 0.3 * t), shadow, 0],
            [round(1 - 0.13 * t), shadow, 0.045],
            [round(1 - 0.047 * t), shadow, 0.37],
            [1, shadow, 0.9],
          ])
        )
      );
      layers.push(
        disk(
          r,
          shade(
            'key' + i,
            [
              [0, spark, 0.065],
              [0.48, spark, 0],
              [0.82, shadow, 0],
              [0.94, shadow, 0.08],
              [1, shadow, 0.26],
            ],
            'cx=".32" cy=".19" r=".83"'
          )
        )
      );
    }
    layers.push('<g style="mix-blend-mode:screen">');
    // One broad upper light and a smaller bounce on the shaded side.
    const rise = i === 2 ? 0.27 : 0.215;
    const top = r - thickness * rise;
    const beam = shade(
      'shine' + i,
      [
        [0, spark, 0],
        [round(1 - t * (rise + 0.17)), spark, 0.18],
        [round(1 - t * (rise + 0.045)), spark, 0.85],
        [round(1 - t * rise), spark, 0.98],
        [1, spark, 0.72],
      ],
      `gradientUnits="userSpaceOnUse" cx="${C}" cy="${C}" r="${r}"`
    );
    const arc = 48 - 6 * i;
    layers.push(reflection(top, -111, arc, thickness * 0.124, beam, 0.84));
    layers.push(reflection(r - thickness * 0.12, 51, arc * 0.84, thickness * 0.061, spark, 0.51));
    layers.push('</g>');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 285.75 285.75"><defs>${defs.join('')}</defs><g>${layers.join('')}</g></svg>`;
}

export const iconStyles = {
  spearmint: { name: 'AppIcon', light, dark },
  spring: {
    name: 'AppIconSpring',
    light: { stripe: '#da1889', base: '#f39dbd' },
    dark: { stripe: '#f39dbd', base: '#570637', reverse: true },
  },
  beach: {
    name: 'AppIconBeach',
    light: { stripe: '#1a85c4', base: '#b6f1f1' },
    dark: { stripe: '#25c2c2', base: '#092f49', reverse: true },
  },
} as const;
export type IconChoice = keyof typeof iconStyles;
