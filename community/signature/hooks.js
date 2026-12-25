/* global host */
/**
 * Signature hooks.
 *
 * The tool holds one piece of drawing data: `strokes`, a string of SVG move
 * commands written by the pad in the template (or a pasted curve path).
 * Everything here turns those inputs into the paths and optional endorsement
 * metadata the template draws:
 *
 *  - parse: tolerant on purpose. Both compact pad form ("M120,300L124,290") and
 *    spaced path data ("M 120 300 L 124 290") read identically, and unreadable
 *    segments are counted into `warning`.
 *  - smooth: 0 keeps the recorded polyline. Above 0 a local Chaikin pass
 *    rounds corners deterministically so every shell matches.
 *  - penStyle: `monoline` keeps a uniform round-cap stroke (default, matching
 *    earlier versions). `fountain` computes a tapered chisel-nib ribbon from
 *    stroke direction. `brush` computes a pressure-swelled organic ribbon.
 *    `fine` renders a crisp hairline stroke.
 *  - inkTone: `custom` reads `color` (or leaves empty for currentColor).
 *    `black`, `midnight` and `charcoal` pin archival tones; `brand` resolves
 *    the active design system's `{color.semantic.primary}` token.
 *  - presentation: `transparent` draws bare ink (default). `baseline` adds a
 *    hairline signing rule. `endorsement` adds optional signer details below
 *    the rule. `stamp` frames the endorsement inside an archival border.
 *
 * Nothing is painted behind the strokes unless the host disables transparentBg.
 * The hook never throws - any failure ends up in `warning` as plain text.
 */

var FRAME_W = 1200;
var FRAME_H = 400;

var MAX_STROKES = 400;
var MAX_POINTS = 6000;
var COORD_LIMIT = 100000;

var PEN_STYLES = { monoline: true, fountain: true, brush: true, fine: true };
var PRESENTATIONS = { transparent: true, baseline: true, endorsement: true, stamp: true };
var INK_PRESETS = {
  black: '#111111',
  midnight: '#1e3a5f',
  charcoal: '#374151',
};

function num(v, fb) {
  var n = typeof v === 'number' ? v : parseFloat(v);
  return isFinite(n) ? n : fb;
}

function clamp(n, lo, hi) { return n < lo ? lo : (n > hi ? hi : n); }

function r1(n) {
  var v = Math.round(n * 10) / 10;
  return v === 0 ? 0 : v;
}

function str(v) {
  return (v == null ? '' : String(v)).trim();
}

function hex(v, fb) {
  var s = str(v).toLowerCase();
  var m3 = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s);
  if (m3) return '#' + m3[1] + m3[1] + m3[2] + m3[2] + m3[3] + m3[3];
  var m6 = /^#?([0-9a-f]{6})$/.exec(s);
  if (m6) return '#' + m6[1];
  var m8 = /^#?([0-9a-f]{6})[0-9a-f]{2}$/.exec(s);
  return m8 ? '#' + m8[1] : fb;
}

async function resolveInkColor(inkTone, rawColor) {
  if (Object.prototype.hasOwnProperty.call(INK_PRESETS, inkTone)) {
    return INK_PRESETS[inkTone];
  }
  if (inkTone === 'brand') {
    var fallback = hex(rawColor, '#1f2937');
    try {
      if (typeof host !== 'undefined' && host && host.tokens && typeof host.tokens.resolve === 'function') {
        var resolved = await host.tokens.resolve('{color.semantic.primary}');
        var brandHex = hex(resolved, '');
        if (brandHex) return brandHex;
      }
    } catch (_) { /* Fall back cleanly when no brand token resolves. */ }
    return fallback;
  }
  return hex(rawColor, '');
}

// ── parse ────────────────────────────────────────────────────────────────────

function parseStrokes(value) {
  var out = { strokes: [], skipped: 0, points: 0, truncated: '' };
  var raw = value == null ? '' : String(value);
  if (!raw.trim()) return out;

  var segs = raw.split(/(?=[Mm])/);
  for (var i = 0; i < segs.length; i++) {
    var seg = segs[i];
    if (!seg || !seg.trim()) continue;
    if (!/^M/.test(seg.trim()) || /[^ML0-9.,\s+-]/.test(seg)) { out.skipped++; continue; }

    var nums = seg.match(/-?(?:\d+\.?\d*|\.\d+)/g) || [];
    var pts = [];
    var bad = false;
    for (var j = 0; j + 1 < nums.length; j += 2) {
      var x = parseFloat(nums[j]);
      var y = parseFloat(nums[j + 1]);
      if (!isFinite(x) || !isFinite(y) || Math.abs(x) > COORD_LIMIT || Math.abs(y) > COORD_LIMIT) {
        bad = true;
        break;
      }
      pts.push([r1(x), r1(y)]);
    }
    if (bad || !pts.length) { out.skipped++; continue; }

    if (out.strokes.length >= MAX_STROKES) { out.truncated = 'strokes'; break; }
    if (out.points + pts.length > MAX_POINTS) {
      pts = pts.slice(0, MAX_POINTS - out.points);
      out.truncated = 'points';
      if (!pts.length) break;
    }
    out.strokes.push(pts);
    out.points += pts.length;
    if (out.truncated) break;
  }
  return out;
}

function serialise(strokes) {
  var parts = [];
  for (var i = 0; i < strokes.length; i++) {
    var pts = strokes[i];
    var s = 'M';
    for (var j = 0; j < pts.length; j++) {
      s += (j ? 'L' : '') + pts[j][0] + ',' + pts[j][1];
    }
    parts.push(s);
  }
  return parts.join(' ');
}

// ── smoothing ────────────────────────────────────────────────────────────────

function polyD(pts) {
  if (!pts.length) return '';
  if (pts.length === 1) return 'M' + pts[0][0] + ',' + pts[0][1] + 'L' + pts[0][0] + ',' + pts[0][1];
  var d = 'M' + pts[0][0] + ',' + pts[0][1];
  for (var i = 1; i < pts.length; i++) d += 'L' + pts[i][0] + ',' + pts[i][1];
  return d;
}

function chaikin(pts, iterations) {
  var cur = pts;
  for (var k = 0; k < iterations; k++) {
    if (cur.length < 3) break;
    var next = [cur[0]];
    for (var i = 0; i < cur.length - 1; i++) {
      var a = cur[i];
      var b = cur[i + 1];
      next.push([r1(a[0] + (b[0] - a[0]) * 0.25), r1(a[1] + (b[1] - a[1]) * 0.25)]);
      next.push([r1(a[0] + (b[0] - a[0]) * 0.75), r1(a[1] + (b[1] - a[1]) * 0.75)]);
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

function smoothPoints(pts, smoothing) {
  if (smoothing <= 0 || pts.length < 3) return { pts: pts, mode: 'raw' };
  return { pts: chaikin(pts, smoothing > 50 ? 2 : 1), mode: 'smooth' };
}

// ── nib ribbon generator ─────────────────────────────────────────────────────

// Builds a closed variable-width outline polygon along `pts`. Pure arithmetic
// so every shell produces identical SVG geometry.
function ribbonPath(pts, penWidth, style) {
  if (!pts.length) return '';
  if (pts.length === 1) {
    var rad = r1(Math.max(0.5, penWidth * (style === 'brush' ? 0.65 : 0.45)));
    var cx = pts[0][0];
    var cy = pts[0][1];
    return 'M' + r1(cx - rad) + ',' + cy
      + 'A' + rad + ',' + rad + ' 0 1,0 ' + r1(cx + rad) + ',' + cy
      + 'A' + rad + ',' + rad + ' 0 1,0 ' + r1(cx - rad) + ',' + cy + 'Z';
  }

  var n = pts.length;
  var cum = [0];
  var totalLen = 0;
  for (var i = 1; i < n; i++) {
    var ddx = pts[i][0] - pts[i - 1][0];
    var ddy = pts[i][1] - pts[i - 1][1];
    totalLen += Math.sqrt(ddx * ddx + ddy * ddy);
    cum.push(totalLen);
  }
  if (totalLen < 0.01) return '';

  // Chisel angle (about 38 deg) gives crisp thick downstrokes and fine upstrokes.
  var nibCos = Math.cos(0.66);
  var nibSin = Math.sin(0.66);

  var left = [];
  var right = [];
  for (var j = 0; j < n; j++) {
    var prev = pts[Math.max(0, j - 1)];
    var next = pts[Math.min(n - 1, j + 1)];
    var tx = next[0] - prev[0];
    var ty = next[1] - prev[1];
    var tlen = Math.sqrt(tx * tx + ty * ty);
    if (tlen < 0.001) {
      tx = 1;
      ty = 0;
    } else {
      tx /= tlen;
      ty /= tlen;
    }
    var nx = -ty;
    var ny = tx;
    var frac = cum[j] / totalLen;

    var hw;
    if (style === 'fountain') {
      // Project stroke normal onto the fixed chisel angle.
      var proj = Math.abs(nx * nibCos + ny * nibSin);
      var edgeTaper = Math.min(1, Math.min(frac, 1 - frac) / 0.14);
      var taper = 0.42 + 0.58 * edgeTaper;
      hw = penWidth * (0.22 + 0.72 * proj) * taper;
    } else {
      // Expressive brush swell with smooth tapered entry and exit.
      var swell = Math.sin(frac * Math.PI);
      var segPrev = j > 0 ? cum[j] - cum[j - 1] : 0;
      var segNext = j < n - 1 ? cum[j + 1] - cum[j] : 0;
      var step = (segPrev + segNext) / (j > 0 && j < n - 1 ? 2 : 1);
      var slowWeight = clamp(1.22 - step / 36, 0.72, 1.25);
      hw = penWidth * (0.2 + 0.92 * Math.pow(swell, 0.65)) * slowWeight;
    }
    hw = Math.max(0.2, hw);

    left.push([r1(pts[j][0] + nx * hw), r1(pts[j][1] + ny * hw)]);
    right.push([r1(pts[j][0] - nx * hw), r1(pts[j][1] - ny * hw)]);
  }

  var d = 'M' + left[0][0] + ',' + left[0][1];
  for (var li = 1; li < left.length; li++) d += 'L' + left[li][0] + ',' + left[li][1];
  for (var ri = right.length - 1; ri >= 0; ri--) d += 'L' + right[ri][0] + ',' + right[ri][1];
  return d + 'Z';
}

function r2(n) {
  var v = Math.round(n * 100) / 100;
  return v === 0 ? 0 : v;
}

function effStrokeWidth(penWidth, penStyle) {
  return penStyle === 'fine'
    ? r2(clamp(penWidth * 0.55, 0.25, 7))
    : r2(penWidth);
}

function strokeRecord(pts, smoothing, penWidth, penStyle) {
  var smoothed = smoothPoints(pts, smoothing);
  if (penStyle === 'fountain' || penStyle === 'brush') {
    var ribbon = ribbonPath(smoothed.pts, penWidth, penStyle);
    if (ribbon) {
      return {
        d: ribbon,
        fill: 'currentColor',
        stroke: 'none',
        strokeWidth: '',
        lineCap: '',
        lineJoin: '',
        opacity: '',
        mode: smoothed.mode,
      };
    }
  }
  var effW = effStrokeWidth(penWidth, penStyle);
  return {
    d: polyD(smoothed.pts),
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: String(effW),
    lineCap: 'round',
    lineJoin: 'round',
    opacity: '',
    mode: smoothed.mode,
  };
}

// ── frame ────────────────────────────────────────────────────────────────────

function inkBox(strokes) {
  var x0 = Infinity;
  var y0 = Infinity;
  var x1 = -Infinity;
  var y1 = -Infinity;
  for (var i = 0; i < strokes.length; i++) {
    for (var j = 0; j < strokes[i].length; j++) {
      var p = strokes[i][j];
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1];
      if (p[1] > y1) y1 = p[1];
    }
  }
  return isFinite(x0) ? { x0: x0, y0: y0, x1: x1, y1: y1 } : null;
}

function trimPad(penWidth, penStyle) {
  if (penStyle === 'brush') return penWidth * 1.45 + 12;
  if (penStyle === 'fountain') return penWidth * 1.05 + 12;
  return penWidth / 2 + 12;
}

function trimmedViewBox(box, penWidth, penStyle) {
  var pad = trimPad(penWidth, penStyle);
  var x = r1(box.x0 - pad);
  var y = r1(box.y0 - pad);
  var w = r1(box.x1 - box.x0 + pad * 2);
  var h = r1(box.y1 - box.y0 + pad * 2);
  return x + ' ' + y + ' ' + w + ' ' + h;
}

// ── designed path data ───────────────────────────────────────────────────────

var PAD_ONLY = /[CcSsQqTtAaHhVvZzml]/;
var PATH_GRAMMAR = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]*$/;

function richPath(value, penWidth, trim, penStyle) {
  var d = (value == null ? '' : String(value)).trim();
  if (!d || !PAD_ONLY.test(d)) return null;
  if (!PATH_GRAMMAR.test(d)) {
    return {
      d: '',
      viewBox: '0 0 ' + FRAME_W + ' ' + FRAME_H,
      trimmed: false,
      warning: 'That signature is not readable SVG path data, so nothing is drawn.',
    };
  }
  var viewBox = '0 0 ' + FRAME_W + ' ' + FRAME_H;
  var trimmed = false;
  var warning = '';
  if (trim) {
    var res = typeof host !== 'undefined' && host && host.geom && host.geom.bounds
      ? host.geom.bounds(d) : null;
    var b = res && res.ok ? res.value : null;
    if (b && isFinite(b.x0) && isFinite(b.y0) && isFinite(b.x1) && isFinite(b.y1)) {
      viewBox = trimmedViewBox(b, penWidth, penStyle);
      trimmed = true;
    } else {
      warning = 'This signature could not be trimmed to the ink on this device.';
    }
  }
  return { d: d, viewBox: viewBox, trimmed: trimmed, warning: warning };
}

function richPathRecords(d, penWidth, penStyle) {
  if (!d) return [];
  if (penStyle === 'fountain') {
    return [
      {
        d: d,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: String(r1(clamp(penWidth * 1.15, 0.35, 8))),
        lineCap: 'square',
        lineJoin: 'bevel',
        opacity: '',
      },
      {
        d: d,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: String(r1(clamp(penWidth * 0.55, 0.25, 4))),
        lineCap: 'round',
        lineJoin: 'round',
        opacity: '0.55',
      },
    ];
  }
  if (penStyle === 'brush') {
    return [
      {
        d: d,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: String(r1(clamp(penWidth * 1.55, 0.5, 10))),
        lineCap: 'round',
        lineJoin: 'round',
        opacity: '0.92',
      },
    ];
  }
  var effW = effStrokeWidth(penWidth, penStyle);
  return [
    {
      d: d,
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: String(effW),
      lineCap: 'round',
      lineJoin: 'round',
      opacity: '',
    },
  ];
}

// ── compute ──────────────────────────────────────────────────────────────────

var memoKey = null;
var memoResult = null;
var transparentBg = true;

async function compute(model) {
  var a = {};
  for (var i = 0; i < model.length; i++) a[model[i].id] = model[i].value;
  transparentBg = a.transparentBg !== false;

  var penStyle = Object.prototype.hasOwnProperty.call(PEN_STYLES, str(a.penStyle))
    ? str(a.penStyle) : 'monoline';
  var inkTone = str(a.inkTone) || 'custom';
  var ink = await resolveInkColor(inkTone, a.color);
  var penWidth = clamp(num(a.penWidth, 1), 0.25, 7);
  var smoothing = clamp(num(a.smoothing, 35), 0, 100);
  var trim = a.trim !== false;
  var presentation = Object.prototype.hasOwnProperty.call(PRESENTATIONS, str(a.presentation))
    ? str(a.presentation) : 'transparent';
  var signerName = str(a.signerName);
  var signerTitle = str(a.signerTitle);
  var signedDate = str(a.signedDate);
  var showRule = presentation !== 'transparent';
  var showEndorsement = presentation === 'endorsement' || presentation === 'stamp';
  var hasMeta = showEndorsement && Boolean(signerName || signerTitle || signedDate);
  var isStamp = presentation === 'stamp';
  var isBaseline = presentation === 'baseline';

  var key = JSON.stringify([
    a.strokes, ink, penStyle, inkTone, penWidth, smoothing, trim,
    presentation, signerName, signerTitle, signedDate,
  ]);
  if (key === memoKey) return memoResult;

  var rich = richPath(a.strokes, penWidth, trim, penStyle);
  if (rich) {
    memoKey = key;
    memoResult = {
      paths: richPathRecords(rich.d, penWidth, penStyle),
      viewBox: rich.viewBox,
      inkColor: ink,
      inkTone: inkTone,
      penStyle: penStyle,
      penStroke: penWidth,
      presentation: presentation,
      showRule: showRule,
      showEndorsement: showEndorsement,
      hasMeta: hasMeta,
      isStamp: isStamp,
      isBaseline: isBaseline,
      signerName: signerName,
      signerTitle: signerTitle,
      signedDate: signedDate,
      strokesValue: rich.d,
      strokeCount: rich.d ? 1 : 0,
      pointCount: 0,
      isEmpty: !rich.d,
      trimmed: rich.trimmed,
      smoothMode: 'raw',
      warning: rich.warning,
    };
    return memoResult;
  }

  var parsed = parseStrokes(a.strokes);
  var paths = [];
  var modes = {};
  for (var s = 0; s < parsed.strokes.length; s++) {
    var rec = strokeRecord(parsed.strokes[s], smoothing, penWidth, penStyle);
    if (rec.d) paths.push({
      d: rec.d,
      fill: rec.fill,
      stroke: rec.stroke,
      strokeWidth: rec.strokeWidth,
      lineCap: rec.lineCap,
      lineJoin: rec.lineJoin,
      opacity: rec.opacity,
    });
    modes[rec.mode] = true;
  }

  var box = inkBox(parsed.strokes);
  var viewBox = trim && box ? trimmedViewBox(box, penWidth, penStyle) : '0 0 ' + FRAME_W + ' ' + FRAME_H;

  var notes = [];
  if (parsed.skipped) {
    notes.push(parsed.skipped + (parsed.skipped === 1 ? ' stroke was' : ' strokes were')
      + ' unreadable and skipped.');
  }
  if (parsed.truncated === 'strokes') {
    notes.push('Only the first ' + paths.length + ' strokes are drawn - this signature is past the '
      + MAX_STROKES + '-stroke limit.');
  } else if (parsed.truncated === 'points') {
    notes.push('This signature is past the ' + MAX_POINTS + '-point limit, so the end of it is not drawn.');
  }

  memoKey = key;
  memoResult = {
    paths: paths,
    viewBox: viewBox,
    inkColor: ink,
    inkTone: inkTone,
    penStyle: penStyle,
    penStroke: penWidth,
    presentation: presentation,
    showRule: showRule,
    showEndorsement: showEndorsement,
    hasMeta: hasMeta,
    isStamp: isStamp,
    isBaseline: isBaseline,
    signerName: signerName,
    signerTitle: signerTitle,
    signedDate: signedDate,
    strokesValue: serialise(parsed.strokes),
    strokeCount: paths.length,
    pointCount: parsed.points,
    isEmpty: paths.length === 0,
    trimmed: trim && !!box,
    smoothMode: modes.smooth ? 'smooth' : 'raw',
    warning: notes.join(' '),
  };
  return memoResult;
}

function onInit(ctx) { return compute(ctx.model); }
function onInput(ctx) { return compute(ctx.model); }

function beforeExport(ctx) {
  if (transparentBg && ctx && ctx.opts) ctx.opts.background = 'transparent';
}
