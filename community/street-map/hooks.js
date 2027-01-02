/**
 * Street Map hooks.
 *
 * lib/map.js finds the city, loads its map and draws it, because that needs the DOM and
 * a download. This hook reads the settings and the GPX route, and hands them over as one
 * encoded value (`_cfg`): a city is free text, so it must never land in a script as code.
 *
 * The GPX route is parsed HERE, with string + regex work only: no DOMParser, so
 * the CLI (jsdom-free hook context) reads the same file the browser does. What
 * the hook hands over is plain [lon, lat] lists - it never projects anything.
 * lib/map.js puts the route through the same projection as the roads, so a route
 * can never sit off the streets it was recorded on.
 *
 * The blueprint and poster themes take their colours from the active brand, checked for
 * contrast here because this is where the brand tokens can be read.
 */

var THEMES = [
  'light',
  'dark',
  'sanctuary',
  'blueprint',
  'transit',
  'poster',
  'nordic',
  'high-contrast',
];

var FRAMES = ['bleed', 'matted', 'poster', 'medallion'];

/* Rendered track points, after downsampling. A watch export can carry tens of
   thousands of trackpoints and every one of them would ride into the extras
   string and the SVG. 1500 is far more than a 900px canvas can show apart. */
var MAX_ROUTE_POINTS = 1500;
var MAX_ROUTE_DOTS = 200;

/* Namespace-tolerant tag matching: <trkpt>, <gpx:trkpt>, <ns1:trkseg> all hit. */
var PT_RE = /<(?:[A-Za-z0-9_.-]+:)?(trkpt|rtept|wpt)\b([^>]*?)\/?>/gi;
var SEG_RE = /<(?:[A-Za-z0-9_.-]+:)?(trkseg|rte)\b[^>]*?>([\s\S]*?)<\/(?:[A-Za-z0-9_.-]+:)?\1\s*>/gi;
var SEG_OPEN_RE = /<(?:[A-Za-z0-9_.-]+:)?(?:trkseg|rte)\b[^>]*?(\/?)>/gi;
var LAT_RE = /\blat\s*=\s*["']?([^"'\s>/]+)/i;
var LON_RE = /\blon\s*=\s*["']?([^"'\s>/]+)/i;

function round6(n) {
  return Math.round(n * 1e6) / 1e6;
}

/* ── Small deterministic hex colour utilities for token-derived themes ──────── */
var HEX3_RE = /^#([0-9a-fA-F]{3})$/;
var HEX6_RE = /^#([0-9a-fA-F]{6})$/;

function parseHex(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  const m3 = HEX3_RE.exec(s);
  if (m3) {
    const h = m3[1];
    return [
      parseInt(h[0] + h[0], 16),
      parseInt(h[1] + h[1], 16),
      parseInt(h[2] + h[2], 16),
    ];
  }
  const m6 = HEX6_RE.exec(s);
  if (m6) {
    const f = m6[1];
    return [
      parseInt(f.slice(0, 2), 16),
      parseInt(f.slice(2, 4), 16),
      parseInt(f.slice(4, 6), 16),
    ];
  }
  return null;
}

function toByte(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function toHex(rgb) {
  const r = toByte(rgb[0]).toString(16);
  const g = toByte(rgb[1]).toString(16);
  const b = toByte(rgb[2]).toString(16);
  return '#' + (r.length < 2 ? '0' + r : r) + (g.length < 2 ? '0' + g : g) + (b.length < 2 ? '0' + b : b);
}

function mixHex(a, b, t) {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return a;
  const u = Math.max(0, Math.min(1, t));
  return toHex([
    ca[0] + (cb[0] - ca[0]) * u,
    ca[1] + (cb[1] - ca[1]) * u,
    ca[2] + (cb[2] - ca[2]) * u,
  ]);
}

function relLum(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  const c = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrastRatio(a, b) {
  const l1 = relLum(a);
  const l2 = relLum(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function ensureContrast(fg, bg, minRatio, fallbackDark, fallbackLight) {
  if (contrastRatio(fg, bg) >= minRatio) return fg;
  const cd = contrastRatio(fallbackDark, bg);
  const cl = contrastRatio(fallbackLight, bg);
  const target = cd >= cl ? fallbackDark : fallbackLight;
  for (let i = 1; i <= 10; i++) {
    const candidate = mixHex(fg, target, i / 10);
    if (contrastRatio(candidate, bg) >= minRatio) return candidate;
  }
  return target;
}

async function resolveBrandToken(ref) {
  if (typeof host === 'undefined' || !host || !host.tokens || typeof host.tokens.resolve !== 'function') {
    return null;
  }
  try {
    const v = await host.tokens.resolve(ref);
    if (typeof v === 'string' && parseHex(v)) return toHex(parseHex(v));
  } catch {
    return null;
  }
  return null;
}

async function deriveBrandPalette(theme) {
  if (theme !== 'colourway' && theme !== 'blueprint' && theme !== 'poster') return null;
  const primary = await resolveBrandToken('{color.semantic.primary}');
  const secondary = await resolveBrandToken('{color.semantic.secondary}');
  const surface = await resolveBrandToken('{color.semantic.surface}');
  const text = await resolveBrandToken('{color.semantic.text}');
  if (!primary && !secondary && !surface && !text && theme !== 'colourway') return null;

  const p = primary || '#335577';
  const s = secondary || p;
  const surf = surface && relLum(surface) > 0.6 ? surface : '#f4f1ea';
  const ink = text && relLum(text) < 0.25 ? text : '#111827';

  if (theme === 'colourway') {
    const ground = surface || surf;
    const dark = '#000000', light = '#ffffff';
    const paper = mixHex(ground, p, 0.08);
    const type = ensureContrast(text || ink, paper, 7, dark, light);
    const road = ensureContrast(mixHex(type, p, 0.24), paper, 7, dark, light);
    const sea = ensureContrast(mixHex(paper, p, 0.72), paper, 2.1, dark, light);
    const park = mixHex(paper, s, 0.36);
    const accent = ensureContrast(s, paper, 3.5, dark, light);
    return {
      bg: paper, road, water: sea, waterLine: ensureContrast(sea, paper, 3, dark, light),
      green: park, building: mixHex(paper, road, 0.2), rail: mixHex(road, paper, 0.28),
      route: accent, ink: type, muted: ensureContrast(mixHex(type, paper, 0.2), ground, 4.5, dark, light),
      rule: mixHex(type, paper, 0.4), mat: ground, band: road, bandInk: paper, grid: '',
    };
  }

  if (theme === 'blueprint') {
    const bpBase = '#0b1e33';
    let bg = mixHex(bpBase, p, 0.26);
    if (relLum(bg) > 0.08) bg = mixHex(bpBase, p, 0.14);
    const road = ensureContrast(mixHex('#edf4fb', p, 0.08), bg, 9, '#0b1e33', '#f4f8fc');
    const water = mixHex(bg, s, 0.24);
    const waterLine = ensureContrast(mixHex('#72a8d8', s, 0.35), bg, 3.2, '#0b1e33', '#b8d7f0');
    let route = ensureContrast('#f5a623', bg, 5.5, '#111111', '#ffd166');
    if (contrastRatio(route, road) < 1.8) route = '#ff9f1c';
    return {
      bg,
      road,
      water,
      waterLine,
      route,
      ink: ensureContrast('#f0f6fc', bg, 9, '#0b1e33', '#ffffff'),
      muted: ensureContrast(mixHex('#a5c2dc', road, 0.2), bg, 4.5, '#0b1e33', '#d9e8f6'),
      rule: ensureContrast(mixHex(bg, road, 0.42), bg, 2.4, '#0b1e33', '#a6c7e2'),
      mat: mixHex(bg, '#000000', 0.22),
      band: mixHex(bg, '#000000', 0.32),
      bandInk: '#f4f8fc',
      grid: mixHex(bg, road, 0.14),
      building: mixHex(bg, road, 0.16),
      green: mixHex(mixHex(bg, '#2f8f5b', 0.3), s, 0.08),
      rail: mixHex(bg, road, 0.5),
    };
  }

  /* Poster: bold duotone screenprint anchored in active brand surface/ink/primary. */
  const posterBg = surf;
  const posterRoad = ensureContrast(p, posterBg, 3.5, ink, '#f4f1ea');
  const posterWater = mixHex(posterBg, posterRoad, 0.18);
  const posterWaterLine = ensureContrast(mixHex(posterBg, s, 0.55), posterBg, 2.2, ink, '#ffffff');
  const posterBand = ensureContrast(p, '#ffffff', 4.5, ink, '#111827');
  const posterBandInk = ensureContrast('#faf8f4', posterBand, 4.8, '#111111', '#ffffff');
  const posterRoute = contrastRatio('#c81e3a', posterRoad) >= 1.5 && contrastRatio('#c81e3a', posterBg) >= 3.5
    ? '#c81e3a'
    : ensureContrast('#d97706', posterBg, 3.5, '#7c2d12', '#fef3c7');
  return {
    bg: posterBg,
    road: posterRoad,
    water: posterWater,
    waterLine: posterWaterLine,
    route: posterRoute,
    ink: ensureContrast(ink, posterBg, 7, '#111827', '#ffffff'),
    muted: ensureContrast(mixHex(ink, posterBg, 0.42), posterBg, 4.5, '#333333', '#e5e7eb'),
    rule: ensureContrast(mixHex(ink, posterBg, 0.25), posterBg, 3.0, '#111827', '#d1d5db'),
    mat: mixHex(posterBg, '#ffffff', 0.45),
    band: posterBand,
    bandInk: posterBandInk,
    grid: '',
    building: mixHex(posterBg, posterRoad, 0.13),
    green: mixHex(posterBg, '#6f9a4e', 0.3),
    rail: mixHex(posterBg, ink, 0.45),
  };
}

/* Pull every point of the wanted kinds out of one chunk of GPX text.
   Anything with a missing or out-of-range coordinate is COUNTED, never
   silently dropped - the count becomes the warning the user sees. */
function readPoints(chunk, kinds, acc) {
  PT_RE.lastIndex = 0;
  var m;
  while ((m = PT_RE.exec(chunk))) {
    if (kinds.indexOf(m[1].toLowerCase()) < 0) continue;
    var attrs = m[2] || '';
    var la = LAT_RE.exec(attrs);
    var lo = LON_RE.exec(attrs);
    var lat = la ? Number(la[1]) : NaN;
    var lon = lo ? Number(lo[1]) : NaN;
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      acc.bad++;
      continue;
    }
    acc.pts.push([round6(lon), round6(lat)]);
  }
}

function parseGpx(text) {
  var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  var out = { lines: [], dots: [], badSegs: 0, badPts: 0, points: 0, empty: !src.trim() };
  if (out.empty) return out;

  /* Tracks and routes: one polyline per <trkseg> / <rte>. */
  var blocks = 0;
  var m;
  SEG_RE.lastIndex = 0;
  while ((m = SEG_RE.exec(src))) {
    blocks++;
    var acc = { pts: [], bad: 0 };
    readPoints(m[2] || '', ['trkpt', 'rtept'], acc);
    out.badPts += acc.bad;
    if (acc.pts.length > 1) out.lines.push(acc.pts);
    else out.badSegs++;
  }

  if (blocks) {
    /* An opening tag with no closing one never became a block. Only counted
       when some block DID parse: with none, the loose scan below reads the
       whole file anyway, so nothing was lost and there is nothing to report. */
    var opens = 0;
    SEG_OPEN_RE.lastIndex = 0;
    while ((m = SEG_OPEN_RE.exec(src))) if (!m[1]) opens++;
    if (opens > blocks) out.badSegs += opens - blocks;
  } else {
    /* No usable wrapper (truncated file, or trackpoints written flat): read the
       document as one line rather than showing the user an empty map. */
    var loose = { pts: [], bad: 0 };
    readPoints(src, ['trkpt', 'rtept'], loose);
    out.badPts += loose.bad;
    if (loose.pts.length > 1) out.lines.push(loose.pts);
  }

  /* Waypoints are dots, never part of a line. */
  var wacc = { pts: [], bad: 0 };
  readPoints(src, ['wpt'], wacc);
  out.badPts += wacc.bad;
  out.dots = wacc.pts.slice(0, MAX_ROUTE_DOTS);

  var total = 0;
  for (var i = 0; i < out.lines.length; i++) total += out.lines[i].length;
  if (total > MAX_ROUTE_POINTS) {
    var stride = Math.ceil(total / MAX_ROUTE_POINTS);
    out.lines = out.lines.map(function (line) {
      var kept = line.filter(function (_, idx) { return idx % stride === 0; });
      var last = line[line.length - 1];
      if (kept[kept.length - 1] !== last) kept.push(last);
      return kept;
    });
    total = 0;
    for (var j = 0; j < out.lines.length; j++) total += out.lines[j].length;
  }
  out.points = total + out.dots.length;
  return out;
}

function routeWarning(p) {
  if (p.empty) return '';
  if (!p.lines.length && !p.dots.length) {
    return 'No route points found in that file. A GPX export from a watch or a phone app should work.';
  }
  var bits = [];
  if (p.badSegs) bits.push(p.badSegs + (p.badSegs === 1 ? ' segment' : ' segments'));
  if (p.badPts) bits.push(p.badPts + (p.badPts === 1 ? ' point' : ' points'));
  if (!bits.length) return '';
  return 'Skipped ' + bits.join(' and ') + ' with no usable coordinates.';
}

function encodePts(pts) {
  return pts.map(function (p) { return p[0] + ',' + p[1]; }).join(';');
}

/* Re-parsing a big GPX on every keystroke of an unrelated slider is pure waste,
   and the route text is the only thing the parse depends on. */
var _lastRoute = null;
var _lastParse = null;

function gpxFor(text) {
  if (_lastParse && _lastRoute === text) return _lastParse;
  _lastRoute = text;
  _lastParse = parseGpx(text);
  return _lastParse;
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/* Switches arrive as booleans from the sidebar and as text from a link. */
function on(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return value !== false && value !== 'false' && value !== '0';
}

function atLeast(min, value, fallback) {
  return Math.max(min, Number(value) || fallback);
}

async function compute(inputs) {
  const theme = THEMES.includes(text(inputs.theme)) ? text(inputs.theme) : 'light';
  const linked = on(inputs.useColourway, false);
  const motion = ['glide', 'layers'].includes(inputs.motion) ? inputs.motion : 'still';
  const landOnly = inputs.mapStyle === 'land';
  const cutWater = landOnly || inputs.mapStyle === 'cutout';
  const frame = FRAMES.includes(text(inputs.frame)) ? text(inputs.frame) : 'bleed';
  const view = text(inputs.view);
  const route = gpxFor(!landOnly && typeof inputs.route === 'string' ? inputs.route : '');
  const cfg = {
    city: text(inputs.city),
    theme,
    frame: landOnly ? 'bleed' : frame,
    landOnly,
    cutWater,
    brand: await deriveBrandPalette(linked ? 'colourway' : theme),
    motion,
    view,
    heading: text(inputs.heading),
    subheading: text(inputs.subheading),
    showTitle: on(inputs.showTitle, false),
    showCoordinates: on(inputs.showCoordinates, false),
    showScale: on(inputs.showScale, false),
    showCompass: on(inputs.showCompass, false),
    minorWeight: atLeast(0.1, inputs.minorRoadWeight, 1),
    majorWeight: atLeast(0.1, inputs.majorRoadWeight, 1),
    waterWeight: atLeast(0.1, inputs.waterWeight, 1),
    showWater: !cutWater && on(inputs.showWater, true),
    showBuildings: !landOnly && on(inputs.showBuildings, false),
    showParks: !landOnly && on(inputs.showParks, false),
    showRail: !landOnly && on(inputs.showRail, false),
    showCredit: on(inputs.showCredit, true),
    roadColor: linked ? '' : text(inputs.roadColor),
    waterColor: linked ? '' : text(inputs.waterColor),
    buildingColor: linked ? '' : text(inputs.buildingColor),
    parkColor: linked ? '' : text(inputs.parkColor),
    railColor: linked ? '' : text(inputs.railColor),
    background: linked ? '' : text(inputs.background),
    transparentBg: !cutWater && on(inputs.transparentBg, false),
    routeColor: linked ? '' : text(inputs.routeColor),
    routeWidth: atLeast(0.2, inputs.routeWidth, 3),
    routeLines: route.lines,
    routeDots: route.dots,
    // Auto-fit only while the viewport is untouched: an explicit pan or zoom
    // has written `view`, and the user's framing always wins from then on.
    routeFit: (route.lines.length > 0 || route.dots.length > 0) && !view,
  };

  return {
    theme,
    frame,
    hasMotion: motion !== 'still',
    // Route report - plain extras, so the template can show them as text.
    routeWarning: routeWarning(route),
    routePoints: route.points,
    routeSegments: route.lines.length,
    // encodeURIComponent keeps ' as it is, and the template quotes this value with one.
    _cfg: encodeURIComponent(JSON.stringify(cfg)).replace(/'/g, '%27'),
  };
}

async function onInit({ model }) {
  return compute(Object.fromEntries(model.map((i) => [i.id, i.value])));
}

async function onInput({ model }) {
  return compute(Object.fromEntries(model.map((i) => [i.id, i.value])));
}
