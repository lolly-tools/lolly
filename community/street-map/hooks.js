/**
 * Street Map hooks.
 *
 * The interactive map itself lives in the template <script> (it needs the DOM
 * and d3, which the sandboxed hook context doesn't have). The hook's job is to
 * normalise input values, derive contrast-checked brand-safe palette overrides
 * for token-aware themes (blueprint, poster), parse GPX routes with pure string
 * work, and expose `_`-prefixed extras so the template script can read values
 * without HTML comment markers from annotateTemplate.
 *
 * The GPX route is parsed HERE, with string + regex work only: no DOMParser, so
 * the CLI (jsdom-free hook context) reads the same file the browser does. What
 * the hook hands over is plain "lon,lat" lists - it never projects anything.
 * Projection stays in the template script, which draws the route with the SAME
 * d3 geoPath/projection objects that draw the roads, so a route can never sit
 * off the streets it was recorded on.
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

function isTrue(v) {
  return v === true || v === 'true';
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
  if (theme !== 'blueprint' && theme !== 'poster') return null;
  const primary = await resolveBrandToken('{color.semantic.primary}');
  const secondary = await resolveBrandToken('{color.semantic.secondary}');
  const surface = await resolveBrandToken('{color.semantic.surface}');
  const text = await resolveBrandToken('{color.semantic.text}');
  if (!primary && !secondary && !surface && !text) return null;

  const p = primary || '#335577';
  const s = secondary || p;
  const surf = surface && relLum(surface) > 0.6 ? surface : '#f4f1ea';
  const ink = text && relLum(text) < 0.25 ? text : '#111827';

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

async function compute(inputs) {
  var rawTheme        = typeof inputs.theme === 'string' ? inputs.theme.trim() : '';
  var theme           = THEMES.indexOf(rawTheme) >= 0 ? rawTheme : 'light';
  var rawFrame        = typeof inputs.frame === 'string' ? inputs.frame.trim() : '';
  var frame           = FRAMES.indexOf(rawFrame) >= 0 ? rawFrame : 'bleed';
  var city            = (inputs.city || 'nuremberg').trim();
  var minorRoadWeight = Math.max(0.1, Number(inputs.minorRoadWeight) || 1);
  var majorRoadWeight = Math.max(0.1, Number(inputs.majorRoadWeight) || 1);
  var waterWeight     = Math.max(0.1, Number(inputs.waterWeight) || 1);
  var showWater       = inputs.showWater !== false && inputs.showWater !== 'false';
  var roadColor       = (inputs.roadColor || '').trim();
  var waterColor      = (inputs.waterColor || '').trim();
  var background      = (inputs.background || '').trim();
  var view            = (inputs.view || '').trim();
  var routeColor      = (inputs.routeColor || '').trim();
  var routeWidth      = Math.max(0.2, Number(inputs.routeWidth) || 3);
  var heading         = typeof inputs.heading === 'string' ? inputs.heading.trim() : '';
  var subheading      = typeof inputs.subheading === 'string' ? inputs.subheading.trim() : '';
  var showTitle       = isTrue(inputs.showTitle);
  var showCoordinates = isTrue(inputs.showCoordinates);
  var showScale       = isTrue(inputs.showScale);
  var showCompass     = isTrue(inputs.showCompass);

  var brandPal = await deriveBrandPalette(theme);
  var route = gpxFor(typeof inputs.route === 'string' ? inputs.route : '');
  var hasRoute = route.lines.length > 0 || route.dots.length > 0;

  return {
    // Declared values - only used in attribute context in the markup (safe).
    theme: theme,
    frame: frame,
    city: city,

    // Route report - plain extras, so the template can show them as text.
    routeWarning: routeWarning(route),
    routePoints: route.points,
    routeSegments: route.lines.length,

    // Extras for the template <script> and safe HTML text nodes (not annotated).
    _theme:           theme,
    _frame:           frame,
    _city:            city,
    _minorRoadWeight: String(minorRoadWeight),
    _majorRoadWeight: String(majorRoadWeight),
    _waterWeight:     String(waterWeight),
    _showWater:       showWater ? 'yes' : 'no',
    _roadColor:       roadColor,
    _waterColor:      waterColor,
    _background:      background,
    _view:            view,
    _heading:         heading,
    _subheading:      subheading,
    _showTitle:       showTitle ? 'yes' : 'no',
    _showCoordinates: showCoordinates ? 'yes' : 'no',
    _showScale:       showScale ? 'yes' : 'no',
    _showCompass:     showCompass ? 'yes' : 'no',
    _routeSegs:       route.lines.map(encodePts).join('|'),
    _routeDots:       encodePts(route.dots),
    _routeColor:      routeColor,
    _routeWidth:      String(routeWidth),
    // Auto-fit only while the viewport is untouched: an explicit pan or zoom
    // has written `view`, and the user's framing always wins from then on.
    _routeFit:        hasRoute && !view ? 'yes' : 'no',
    // Brand-derived overrides (empty strings when no token resolver is active).
    _bBg:             brandPal ? brandPal.bg : '',
    _bRoad:           brandPal ? brandPal.road : '',
    _bWater:          brandPal ? brandPal.water : '',
    _bWaterLine:      brandPal ? brandPal.waterLine : '',
    _bRoute:          brandPal ? brandPal.route : '',
    _bInk:            brandPal ? brandPal.ink : '',
    _bMuted:          brandPal ? brandPal.muted : '',
    _bRule:           brandPal ? brandPal.rule : '',
    _bMat:            brandPal ? brandPal.mat : '',
    _bBand:           brandPal ? brandPal.band : '',
    _bBandInk:        brandPal ? brandPal.bandInk : '',
    _bGrid:           brandPal ? brandPal.grid : '',
  };
}

async function onInit({ model }) {
  return compute(Object.fromEntries(model.map(function (i) { return [i.id, i.value]; })));
}

async function onInput({ model }) {
  return compute(Object.fromEntries(model.map(function (i) { return [i.id, i.value]; })));
}
