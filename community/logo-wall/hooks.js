/**
 * Logo Wall - hooks.
 *
 * The wall is ONE <svg> (template.html) drawn at the canvas's own size, WALL_W by
 * WALL_H, which must match tool.json render.width/height. An <svg> root is what
 * lets every shell export the wall the same way: the web shell clones it, and the
 * CLI, the TUI and the MCP server write SVG with no browser and draw PNG from that
 * SVG with resvg. This hook does all of the layout; the template only places what
 * it is given:
 *   - wallCells: one entry per placed logo, with its box in wall pixels (x, y, w,
 *     h). An image logo becomes an <image> fitted into the box with
 *     preserveAspectRatio "xMidYMid meet", the SVG twin of the CSS object-fit:
 *     contain the HTML grid used. A logo rendered as vector carries cellSvg, a
 *     nested one-ink <svg> placed in the same box, so toggling it never moves it.
 *   - wallHeadings: tier headings ("Gold partners") when the logos carry tiers.
 *   - wallDefs and wallClip: the greyscale filter, and the clip that crops a step
 *     and repeat backdrop at the padding edge.
 * The box maths reproduces the CSS grid the template used before 1.5.0 exactly:
 * equal columns and rows inside the padding, the logo box size% of its cell and
 * centred, overflow visible. A wall saved before 1.5.0 lays out the same.
 *
 * A canvas of another shape (1080 x 1920, an A4 page) is laid out for that shape
 * rather than letterboxed. The engine tells every hook the canvas size
 * (ctx.canvasSize, engine 1.293) and runs onInput again when it changes, because
 * the manifest declares render.followsCanvasSize; the wall then lays the logos out
 * in a frame of that shape (see frameFor), so the live preview, the SVG and every
 * raster draw the same wall. An export at a shape other than the canvas's (a batch
 * row, an older engine that sends no canvas size) is laid out again in
 * beforeExport: it rewrites the <svg> in the node it is handed and afterExport
 * puts the canvas back. An export at the canvas's own shape is the canvas as drawn.
 *
 * The per-logo list (buildItems) carries url, opacity, greyscale and an effective
 * size that folds in optical-weight balancing (heavier logos shrink, lighter grow)
 * and the Presence tier.
 *
 * "Render as vector" is opt-in - the wall-wide "Render all as vector" toggle, or
 * per logo in its block: each logo is independently an image or flattened to one
 * ink colour.
 *   - a raster logo is decoded on an offscreen <canvas>, thresholded to 1-bit (the
 *     background dropped first so a solid tile never traces as a square), and traced -
 *     marching-squares boundary → Douglas–Peucker simplify → corner-aware cubic
 *     Béziers (smooth real paths, holes via even-odd fill);
 *   - an SVG logo is inlined verbatim and recoloured (no trace), so it stays
 *     pixel-perfect; <style>/class paint is stripped so the single ink always wins.
 *
 * Each logo is fitted to its own CONTENT box (margins trimmed, measured at a fixed
 * sample size) so huge and tiny copies normalise alike; optical-weight balancing
 * then sizes by artwork footprint so the wall reads evenly. Trimming covers BOTH
 * kinds without tracing anything: a raster is canvas-cropped to its content box,
 * an SVG keeps its own markup and gets its root viewBox rewritten to the same
 * measured box (still fully vector, still full colour). "Trim margins" (default
 * on) is the escape hatch for logos whose clear-space padding is deliberate.
 *
 * Tiers: a logo's `tier` text groups it. Each tier is laid out as its own group
 * of rows, in the order the tiers first appear, under an optional heading. With
 * "Step down" sizing each tier below the first takes one more logo per row, so
 * higher tiers read larger; Presence, Size % and balancing still apply inside
 * every cell. A wall with no tiers lays out exactly as before.
 *
 * Efficiency: decoded images, traced paths, inlined SVGs and content boxes are each
 * cached per URL; each logo's traced grid is capped (MAX_CELLS_PER_LOGO); stale
 * caches are pruned to the logos currently on the wall.
 *
 * Pixel work (balancing, trimming, white-box removal, tracing an image) needs a
 * 2D canvas behind host.raster. The CLI, the TUI and a local or self-hosted MCP
 * server install one when @napi-rs/canvas is present. A shell without one (a
 * lean install, the hosted MCP function) still renders the wall: each of those
 * steps is skipped with one warning through host.log that says which, and an SVG
 * logo can still be recoloured to the ink because that needs no pixels.
 */

// The wall's drawing size in px. Must match tool.json render.width/height: the
// canvas is that size in the web shell and the CLI exports at it.
var WALL_W = 1280;
var WALL_H = 720;
// The frame a wall is laid out in at the manifest's canvas size. A canvas or an
// export of another shape lays out in a frame of that shape (frameFor).
var CANVAS_FRAME = { W: WALL_W, H: WALL_H };

// Upper bound on a single logo's sampling grid, so a big source can't blow up
// tracing time/output (≈ an 800×800 grid; rings are Douglas–Peucker-simplified,
// so a finer grid sharpens edge PLACEMENT without exploding the path data).
var MAX_CELLS_PER_LOGO = 640000;
// The trace samples on a grid LARGER than the source bitmap (up to 2× its longest
// edge, capped below) with smoothing interpolation on - the threshold then cuts
// through interpolated ramps, so contour edges land at sub-pixel positions of the
// original image instead of snapping to its pixel grid.
var TRACE_SUPERSAMPLE = 2;
var TRACE_MAX_EDGE = 800;

// Per-logo "Presence" tiers → a size multiplier applied on TOP of any auto-balance:
// balance first equalises optical weight, then Presence deliberately biases a logo
// up or down (a headline sponsor reads large, a minor one small). The sponsor-tier
// weighting control. Unknown values fall back to Normal (×1).
var PRESENCE = { hero: 1.6, large: 1.25, normal: 1, small: 0.72 };
function presenceMul(v) { return PRESENCE[v] != null ? PRESENCE[v] : 1; }

// Decoded-image cache: url -> in-flight Promise<Image> (shared across re-renders).
var _imgCache = {};
// Traced-path cache: key -> { d, cols, rows } in grid-unit coords.
var _traceCache = {};
// Content-box cache: url -> { fx, fy, fw, fh, weight } - the artwork's bounding box
// as fractions of the image (margins trimmed) plus its ink coverage, both measured
// at a fixed sample size so source resolution doesn't matter. Drives layout + balance.
var _boxCache = {};
// Inlined-SVG cache: url -> Promise<{ inner, vbx, vby, vbw, vbh }> for vector
// logos, which are inlined (and recoloured) rather than traced.
var _svgCache = {};
// Raw SVG markup cache: url -> Promise<string> (feeds both the inline parse and
// the viewBox-rewrite trim below).
var _svgTextCache = {};
// Trimmed-SVG cache: url -> data-URL of the SVG with its root viewBox rewritten
// to the measured content box (or the original url when already tight / on
// failure). The SVG twin of _cropCache: same measured box, no rasterising and no
// tracing - the markup ships unchanged apart from the root tag.
var _svgTrimCache = {};
// Content-trimmed raster cache: url -> data-URL of the logo cropped to its content
// box (margins removed). A full-colour raster logo renders from this so it fits its
// cell exactly like the vector path does (whose viewBox is already the content box) -
// toggling "Render as vector" no longer changes the apparent size. Cached per url.
var _cropCache = {};
// Self-contained href cache: url -> Promise<data: URL>. A catalog or remote url
// would not survive the trip into a standalone .svg file, so each logo the wall
// draws is carried as its own bytes.
var _embedCache = {};
// Remembered for beforeExport (which only sees format/opts).
var _transparent = false, _bg = '#ffffff', _monolithBg = '';
// The last layout's decisions and the frame it filled, for an export at another
// shape (restage), and what that export changed, for afterExport to put back.
var _last = null, _staged = null;
// Degradation warnings already written, so a shell that re-renders on every
// keystroke does not repeat them.
var _warned = {};

// ── small helpers ────────────────────────────────────────────────────────────

function inputsFrom(model) { var o = {}; model.forEach(function (i) { o[i.id] = i.value; }); return o; }
// An empty cell (a CSV column left blank) means "the default", not zero.
function num(v, d) { if (v === '' || v == null) return d; var x = Number(v); return isFinite(x) ? x : d; }
// A block row's on/off field. The compact link form and a CSV import both carry
// it as text, and the string "false" is truthy, so read the words.
function flag(v) {
  if (typeof v === 'string') return /^(true|1|yes|on)$/i.test(v.trim());
  return v === true || v === 1;
}
// A tier name as typed, tidied: one line, single spaces, bounded.
function tierName(v) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 80);
}
// Write one degradation warning per session through host.log.
function warnOnce(key, msg) {
  if (_warned[key]) return;
  _warned[key] = true;
  if (host.log) host.log('warn', 'Logo Wall: ' + msg);
}
// === lolly:shared clamp - generated from community/_shared/math.js; edit there and run npm run sync:shared ===
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
// === /lolly:shared clamp ===
function f2(v) { return Math.round(v * 100) / 100; }
// === lolly:shared esc - generated from community/_shared/text.js; edit there and run npm run sync:shared ===
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
// === /lolly:shared esc ===
// A valid-ish CSS colour string, or a fallback. Keeps stray input out of the SVG.
function color(v, fallback) { var s = (typeof v === 'string' ? v : '').trim(); return s ? s : fallback; }

// Whether this shell can decode pixels (a real browser canvas with a 2D context).
// === lolly:shared canRaster - generated from community/_shared/raster.js; edit there and run npm run sync:shared ===
function canRaster() {
  return !!(host.raster && host.raster.canRaster());
}
// === /lolly:shared canRaster ===

// Pixel work needs BOTH halves: host.raster to decode, and a 2D canvas in this realm
// to read and write pixels. The Node shells install one behind their jsdom when
// @napi-rs/canvas is present; where it is not, host.raster can still be there while
// a canvas answers getContext with nothing. Probed once, so a realm without a canvas
// is asked a single time.
var _canvasOk = null;
function canPixels() {
  if (!canRaster()) return false;
  if (_canvasOk === null) {
    try {
      var c = typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : null;
      if (c) { c.width = 1; c.height = 1; }
      _canvasOk = !!(c && c.getContext && c.getContext('2d'));
    } catch (e) { _canvasOk = false; }
  }
  return _canvasOk;
}

// === lolly:shared loadImage - generated from community/_shared/raster.js; edit there and run npm run sync:shared ===
function loadImage(url) {
  if (!host.raster) return Promise.reject(new Error('no raster'));
  return host.raster.decode(url);
}
// === /lolly:shared loadImage ===

function getImage(url) {
  if (_imgCache[url]) return _imgCache[url];
  var promise = loadImage(url);
  _imgCache[url] = promise;
  // Drop a failed load so a later attempt can retry rather than reuse the reject.
  promise.catch(function () { if (_imgCache[url] === promise) delete _imgCache[url]; });
  return promise;
}

// Sample an image into a cols×rows grid of raw luminance (0..255) + alpha (0..255).
// Raw (not composited onto white) so the threshold can treat transparency as
// "not ink" regardless of the underlying colour. Returns null with no 2D canvas.
function sampleRGBA(img, cols, rows) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  var c = document.createElement('canvas');
  c.width = cols; c.height = rows;
  var ctx = c.getContext && c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';
  var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;
  ctx.clearRect(0, 0, cols, rows);
  ctx.drawImage(img, 0, 0, cols, rows);
  var data;
  try { data = ctx.getImageData(0, 0, cols, rows).data; }
  catch (e) { return null; } // tainted canvas (cross-origin asset)
  var lum = new Uint8Array(cols * rows), alpha = new Uint8Array(cols * rows);
  var r = new Uint8Array(cols * rows), g2 = new Uint8Array(cols * rows), b2 = new Uint8Array(cols * rows);
  for (var i = 0, p = 0; i < lum.length; i++, p += 4) {
    r[i] = data[p]; g2[i] = data[p + 1]; b2[i] = data[p + 2];
    lum[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) | 0;
    alpha[i] = data[p + 3];
  }
  return { lum: lum, alpha: alpha, r: r, g: g2, b: b2, cols: cols, rows: rows };
}

// Resolution-independent CONTENT box + optical weight of a logo.
//
// Samples the image at a fixed longest edge S (so a 4000px and an 80px copy of the
// same logo measure identically), then finds the artwork's bounding box - trimming
// transparent margins, or, when the logo sits on a flat colour, margins matching
// that background. Returns the box as fractions of the image plus the ink coverage
// over that box (mean opacity×darkness), so layout fits each logo by its real
// content and balancing weighs heavy vs light artwork fairly regardless of how the
// source was cropped or exported. Weight is independent of the vector threshold, so
// dragging Threshold doesn't re-weigh. Cached per url.
function measureContent(url, img) {
  if (_boxCache[url]) return _boxCache[url];
  if (typeof document === 'undefined' || !document.createElement) return null;
  var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;
  var S = 96, cols, rows;                   // fixed sample, longest edge S
  if (iw >= ih) { cols = S; rows = Math.max(1, Math.round(S * ih / iw)); }
  else { rows = S; cols = Math.max(1, Math.round(S * iw / ih)); }

  var c = document.createElement('canvas');
  c.width = cols; c.height = rows;
  var ctx = c.getContext && c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, cols, rows);
  ctx.drawImage(img, 0, 0, cols, rows);
  var data;
  try { data = ctx.getImageData(0, 0, cols, rows).data; }
  catch (e) { return null; }                // tainted canvas (cross-origin asset)

  // A flat background fills every edge, so its colour shows in ALL four corners; if
  // even one corner is (near-)transparent the logo is alpha-keyed and alpha alone
  // marks content. The colour reference is the per-channel MEDIAN of the corners, so
  // a logo that runs into one corner doesn't poison it the way a mean would.
  function corner(x, y) { var p = (y * cols + x) * 4; return [data[p], data[p + 1], data[p + 2], data[p + 3]]; }
  var cs = [corner(0, 0), corner(cols - 1, 0), corner(0, rows - 1), corner(cols - 1, rows - 1)];
  function med4(a) { var s = a.slice().sort(function (m, n) { return m - n; }); return (s[1] + s[2]) / 2; }
  var bgOpaque = cs.filter(function (q) { return q[3] >= 32; }).length === 4;
  var bg = [0, 1, 2].map(function (k) { return med4([cs[0][k], cs[1][k], cs[2][k], cs[3][k]]); });

  var minX = cols, minY = rows, maxX = -1, maxY = -1, presence = 0, lumSum = 0;
  for (var y = 0; y < rows; y++) {
    for (var x = 0; x < cols; x++) {
      var p = (y * cols + x) * 4, a = data[p + 3];
      if (a < 24) continue;                 // transparent → background
      var content;
      if (!bgOpaque) {
        content = true;                     // any opaque pixel is artwork
      } else {
        var dr = data[p] - bg[0], dg = data[p + 1] - bg[1], db = data[p + 2] - bg[2];
        content = (dr * dr + dg * dg + db * db) > 1200;  // differs from the flat bg
      }
      if (!content) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      var cov = a / 255;
      presence += cov;                      // footprint of the artwork (any colour)
      lumSum += cov * (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
    }
  }

  var box;
  if (maxX < minX) {                        // nothing distinct from the bg → whole image
    box = { fx: 0, fy: 0, fw: 1, fh: 1, weight: 0.01, contentLum: 128, bgOpaque: bgOpaque, bg: bg };
  } else {
    var bw = maxX - minX + 1, bh = maxY - minY + 1, sq = Math.max(bw, bh);
    box = {
      fx: minX / cols, fy: minY / rows, fw: bw / cols, fh: bh / rows,
      // Optical weight = how much of the bounding SQUARE the artwork covers, by ANY
      // colour (not just darkness) - so a thin/tall mark reads light and a white or
      // reverse (light-on-dark) mark is weighed by its real footprint, fair under
      // invert and on dark backgrounds.
      weight: Math.max(0.01, presence / (sq * sq)),
      contentLum: presence ? lumSum / presence : 128,   // mean brightness of the artwork
      bgOpaque: bgOpaque, bg: bg,                        // reused by the trace to drop the background
    };
  }
  _boxCache[url] = box;
  return box;
}

// A full-colour raster logo, cropped to its content box (margins removed), as a
// data URL. The vector path already fits each logo to its trimmed content box (the
// nested <svg> viewBox), but an <image> fitted with "meet" fits the WHOLE image -
// transparent / flat-colour margins included - so the same logo looked smaller as
// an image than as vector, and toggling "Render as vector" jumped its size.
// Cropping the bitmap to the same content box makes both paths letterbox the SAME
// artwork into the SAME size% box. A pre-cropped bitmap, rather than a clip, keeps
// the <image> plain, so it embeds faithfully in every format and every lowering
// (EMF, EPS, DXF and Penpot skip or flatten clips). Returns the original url
// unchanged when there's no meaningful margin to trim, when pixels can't be read
// (no canvas), or on failure.
function getTrimmedRaster(url, img, box, knockout) {
  var cacheKey = url + '|k' + (knockout ? 1 : 0);
  if (_cropCache[cacheKey] !== undefined) return _cropCache[cacheKey];
  if (!box) return url;
  // Would the white-box knockout below actually run? Only on an opaque
  // NEAR-WHITE flat background - the "logo lifted off an old slide" case. A
  // coloured or dark tile is often part of the mark itself, so it stays.
  var whiteBg = knockout && box.bgOpaque && box.bg
    && box.bg[0] >= 235 && box.bg[1] >= 235 && box.bg[2] >= 235;
  // Already tight AND nothing to knock out - re-encoding would only cost quality.
  if (!whiteBg && box.fx <= 0.012 && box.fy <= 0.012 && box.fw >= 0.976 && box.fh >= 0.976) {
    _cropCache[cacheKey] = url; return url;
  }
  if (typeof document === 'undefined' || !document.createElement) return url;
  var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return url;
  // Content box in source pixels (rounded outward by a pixel so we never shave the
  // mark's own edge), clamped to the image.
  var sx = clamp(Math.floor(box.fx * iw) - 1, 0, iw - 1);
  var sy = clamp(Math.floor(box.fy * ih) - 1, 0, ih - 1);
  var sw = clamp(Math.ceil((box.fx + box.fw) * iw) + 1, sx + 1, iw) - sx;
  var sh = clamp(Math.ceil((box.fy + box.fh) * ih) + 1, sy + 1, ih) - sy;
  if (sw <= 0 || sh <= 0) { _cropCache[cacheKey] = url; return url; }
  try {
    var c = document.createElement('canvas');
    c.width = sw; c.height = sh;
    var ctx = c.getContext && c.getContext('2d');
    if (!ctx) return url;
    // Draw at native resolution (no downscale) so the crop loses no detail.
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    if (whiteBg) knockoutWhite(ctx, sw, sh, box.bg);
    var out = c.toDataURL('image/png');   // PNG keeps the logo's transparency
    _cropCache[cacheKey] = out;
    return out;
  } catch (e) {                            // tainted canvas, or toDataURL refused
    _cropCache[cacheKey] = url;
    return url;
  }
}

// Make a near-white flat background transparent, in place on the crop's canvas.
// Border-connected flood fill, not a global colour key: only the region reachable
// from the edges within tolerance of the background is cleared, so white INSIDE
// the mark (letter counters enclosed by ink, a white glyph on a kept tile)
// survives. Each cleared pixel keeps alpha in proportion to its distance from
// the background colour, so antialiased edges fade out instead of leaving a
// hard white fringe on a dark wall; a one-pixel feather ring softens the rest.
function knockoutWhite(ctx, w, h, bg) {
  var id;
  try { id = ctx.getImageData(0, 0, w, h); } catch (e) { return; }
  var d = id.data, n = w * h;
  var TOL = 60, TOL2 = TOL * TOL;
  var dist2 = function (p) {
    var dr = d[p] - bg[0], dg = d[p + 1] - bg[1], db = d[p + 2] - bg[2];
    return dr * dr + dg * dg + db * db;
  };
  var reached = new Uint8Array(n);
  var stack = [];
  var seed = function (i) {
    if (reached[i]) return;
    var p = i * 4;
    if (d[p + 3] === 0) { reached[i] = 1; return; }   // already transparent: pass through
    if (dist2(p) < TOL2) { reached[i] = 1; stack.push(i); }
  };
  for (var x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (var y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (stack.length) {
    var i = stack.pop(), p = i * 4;
    // Soft clear: pure background → fully transparent; a pixel part-way to the
    // ink keeps part of its alpha (≈ un-blending "logo over white").
    var a = Math.round(Math.sqrt(dist2(p)) / TOL * 255);
    d[p + 3] = Math.min(d[p + 3], a);
    var cx = i % w, cy = (i / w) | 0;
    if (cx > 0) seed(i - 1);
    if (cx < w - 1) seed(i + 1);
    if (cy > 0) seed(i - w);
    if (cy < h - 1) seed(i + w);
  }
  // Feather: an opaque pixel touching the cleared region is the antialiased rim -
  // knock its alpha back by how close to the background it still is.
  for (var j = 0; j < n; j++) {
    if (reached[j]) continue;
    var jx = j % w, jy = (j / w) | 0;
    var edge = (jx > 0 && reached[j - 1]) || (jx < w - 1 && reached[j + 1])
      || (jy > 0 && reached[j - w]) || (jy < h - 1 && reached[j + w]);
    if (!edge) continue;
    var q = j * 4;
    var f = Math.min(1, Math.sqrt(dist2(q)) / (TOL * 2));
    d[q + 3] = Math.round(d[q + 3] * f);
  }
  ctx.putImageData(id, 0, 0);
}

// ── SVG logos: inline instead of trace ───────────────────────────────────────
// A logo that's already a vector (SVG) is inlined verbatim and recoloured to the
// ink colour - no rasterise-and-trace round-trip, so it stays pixel-perfect. The
// uploaded SVG was sanitised at ingest (DOMPurify, scripts stripped), so the
// markup is safe to inline.

// Drop fill/stroke paint from every element so the wrapping group's single ink
// shows through (a flat monochrome logo). Geometry is left untouched. Two shapes
// are preserved: a `fill:none` stays none (so an open line-art path doesn't flood
// into a blob), and an element that WAS stroked keeps a stroke set to currentColor
// (which the wrapper resolves to the ink) so stroke-only marks don't vanish.
function stripPaint(el) {
  var all = el.querySelectorAll('*');
  for (var i = 0; i < all.length; i++) {
    var e = all[i];
    var style = e.getAttribute('style') || '';
    var fillNone = /(?:^|;)\s*fill\s*:\s*none/i.test(style)
      || (e.getAttribute('fill') || '').trim().toLowerCase() === 'none';
    var strokeStyled = /(?:^|;)\s*stroke\s*:/i.test(style) && !/(?:^|;)\s*stroke\s*:\s*none/i.test(style);
    var strokeAttr = e.hasAttribute('stroke') && (e.getAttribute('stroke') || '').trim().toLowerCase() !== 'none';
    var hadStroke = strokeStyled || strokeAttr;
    e.removeAttribute('fill');
    e.removeAttribute('stroke');
    if (style) {
      style = style.replace(/(?:^|;)\s*(?:fill|stroke)\s*:[^;]*/gi, '');
      if (style.replace(/[;\s]/g, '')) e.setAttribute('style', style); else e.removeAttribute('style');
    }
    if (fillNone) e.setAttribute('fill', 'none');
    if (hadStroke) e.setAttribute('stroke', 'currentColor');
  }
}

// Resolve an SVG length attribute to user units; "%" is taken of `pctOf`.
function svgLen(v, fallback, pctOf) {
  if (v == null || v === '') return fallback;
  v = String(v).trim();
  if (v.charAt(v.length - 1) === '%') {
    var pct = parseFloat(v);
    return isFinite(pct) ? (pct / 100) * pctOf : fallback;
  }
  var num = parseFloat(v);
  return isFinite(num) ? num : fallback;
}

// Drop a full-bleed backing <rect>. Recolouring everything to one ink colour
// would otherwise turn a logo's background rectangle (often white or transparent
// originally) into a solid ink block over the artwork - the user only wants the
// logo's own shapes filled. We remove any <rect> that covers ~the whole viewBox
// (untransformed top-level case, which is how backing rects are nearly always
// authored). A rect using width/height="100%" is caught via svgLen.
function removeBackgroundRects(svg, vbx, vby, vbw, vbh) {
  if (!vbw || !vbh) return;
  var tol = 0.04;
  var rects = svg.querySelectorAll('rect');
  for (var i = 0; i < rects.length; i++) {
    var r = rects[i];
    var w = svgLen(r.getAttribute('width'), 0, vbw);
    var h = svgLen(r.getAttribute('height'), 0, vbh);
    var x = svgLen(r.getAttribute('x'), 0, vbw);
    var y = svgLen(r.getAttribute('y'), 0, vbh);
    var coversW = w >= vbw * (1 - tol) && x <= vbx + vbw * tol;
    var coversH = h >= vbh * (1 - tol) && y <= vby + vbh * tol;
    if (coversW && coversH && r.parentNode) r.parentNode.removeChild(r);
  }
}

// A width/height attribute as a plain number ONLY when unitless or px - %/em/etc.
// carry context we don't have, so reject them (→ 0, caller falls back to the
// viewBox guess) rather than mis-scale (parseFloat('1em') would yield 1).
function svgDim(v) {
  if (v == null) return 0;
  v = String(v).trim().replace(/px$/i, '');
  if (/[a-z%]/i.test(v)) return 0;
  var n = parseFloat(v);
  return isFinite(n) && n > 0 ? n : 0;
}

// Defence-in-depth: strip anything executable from inlined SVG markup, whatever
// its source (uploads are DOMPurify-sanitised at ingest; this also covers library
// SVGs and any post-ingest tampering). We only ever inline static geometry.
function hardenSvg(svg) {
  // <style> is dropped too: a class-based fill (the common Illustrator/Inkscape
  // "CSS"/"Style Elements" export, e.g. .st0{fill:#e2231a}) would otherwise beat the
  // wrapping group's ink and leak the source colour - breaking the one-ink wall - and
  // an @import / url() inside it would fetch off-device. Removing <style> + every
  // class attribute leaves the group ink the only paint source.
  var bad = svg.querySelectorAll('script, foreignObject, animate, animateTransform, animateMotion, set, style');
  for (var i = bad.length - 1; i >= 0; i--) { if (bad[i].parentNode) bad[i].parentNode.removeChild(bad[i]); }
  var all = svg.querySelectorAll('*');
  for (var j = 0; j < all.length; j++) {
    var e = all[j], attrs = e.attributes;
    e.removeAttribute('class');
    for (var k = attrs.length - 1; k >= 0; k--) {
      var name = attrs[k].name, low = name.toLowerCase(), val = attrs[k].value || '';
      if (low.indexOf('on') === 0) { e.removeAttribute(name); continue; }              // event handlers
      if ((low === 'href' || low === 'xlink:href' || low === 'src') && !/^\s*#/.test(val)) {
        e.removeAttribute(name); continue;                                             // keep only #fragment refs
      }
      if (/url\(\s*['"]?\s*(?:https?:|\/\/|data:text|javascript:)/i.test(val)) e.removeAttribute(name);
    }
  }
}

// Convert shapes the SVG→PDF path walker doesn't render (polygon, polyline,
// ellipse) into <path>, so inlined logos survive every export format.
// circle/rect/line are already handled by the walker.
function normalizeShapes(svg) {
  var doc = svg.ownerDocument, NS = 'http://www.w3.org/2000/svg';
  function repl(el, d) {
    if (!d) return;
    var path = doc.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    var tf = el.getAttribute('transform'); if (tf) path.setAttribute('transform', tf);
    if (el.parentNode) el.parentNode.replaceChild(path, el);
  }
  function ptsToPath(el, close) {
    var nums = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number).filter(isFinite);
    if (nums.length < 4) return '';
    var d = 'M' + nums[0] + ' ' + nums[1];
    for (var i = 2; i + 1 < nums.length; i += 2) d += 'L' + nums[i] + ' ' + nums[i + 1];
    return d + (close ? 'Z' : '');
  }
  var polys = svg.querySelectorAll('polygon');
  for (var a = polys.length - 1; a >= 0; a--) repl(polys[a], ptsToPath(polys[a], true));
  var lines = svg.querySelectorAll('polyline');
  for (var b = lines.length - 1; b >= 0; b--) repl(lines[b], ptsToPath(lines[b], false));
  var ells = svg.querySelectorAll('ellipse');
  for (var c = ells.length - 1; c >= 0; c--) {
    var e = ells[c];
    var cx = parseFloat(e.getAttribute('cx')) || 0, cy = parseFloat(e.getAttribute('cy')) || 0;
    var rx = parseFloat(e.getAttribute('rx')) || 0, ry = parseFloat(e.getAttribute('ry')) || 0;
    if (rx <= 0 || ry <= 0) continue;
    var kx = rx * 0.5522847498307936, ky = ry * 0.5522847498307936;
    repl(e, 'M' + (cx - rx) + ' ' + cy
      + 'C' + (cx - rx) + ' ' + (cy - ky) + ' ' + (cx - kx) + ' ' + (cy - ry) + ' ' + cx + ' ' + (cy - ry)
      + 'C' + (cx + kx) + ' ' + (cy - ry) + ' ' + (cx + rx) + ' ' + (cy - ky) + ' ' + (cx + rx) + ' ' + cy
      + 'C' + (cx + rx) + ' ' + (cy + ky) + ' ' + (cx + kx) + ' ' + (cy + ry) + ' ' + cx + ' ' + (cy + ry)
      + 'C' + (cx - kx) + ' ' + (cy + ry) + ' ' + (cx - rx) + ' ' + (cy + ky) + ' ' + (cx - rx) + ' ' + cy + 'Z');
  }
}

// The realm's XML parser: the global in a page, the jsdom window's on the CLI and
// the MCP server (they install `window` but not `DOMParser` itself), none in a
// Worker. Recolouring an SVG logo needs only this, never pixels.
function xmlParser() {
  if (typeof DOMParser !== 'undefined') return new DOMParser();
  if (typeof window !== 'undefined' && window && window.DOMParser) return new window.DOMParser();
  return null;
}

function parseSvg(text) {
  var out = { inner: '', vbx: 0, vby: 0, vbw: 0, vbh: 0 };
  var parser = xmlParser();
  if (!parser) return out;
  var svg = parser.parseFromString(text, 'image/svg+xml').querySelector('svg');
  if (!svg) return out;
  var vb = svg.getAttribute('viewBox');
  if (vb) {
    var p = vb.split(/[\s,]+/).map(Number);
    if (p.length === 4) { out.vbx = p[0]; out.vby = p[1]; out.vbw = p[2]; out.vbh = p[3]; }
  }
  if (!out.vbw || !out.vbh) {
    out.vbw = svgDim(svg.getAttribute('width')) || out.vbw;
    out.vbh = svgDim(svg.getAttribute('height')) || out.vbh;
  }
  if (!out.vbw || !out.vbh) { out.vbw = out.vbw || 100; out.vbh = out.vbh || 100; }
  hardenSvg(svg);                                            // strip anything executable
  normalizeShapes(svg);                                      // polygon/polyline/ellipse → path
  removeBackgroundRects(svg, out.vbx, out.vby, out.vbw, out.vbh); // drop full-bleed backing rect
  stripPaint(svg);                                           // recolour to the ink fill
  out.inner = svg.innerHTML;
  return out;
}

function getSvgText(url) {
  if (_svgTextCache[url]) return _svgTextCache[url];
  var promise = (host.assets && host.assets.bytes)
    ? host.assets.bytes(url).then(function (b) { return new TextDecoder().decode(b); }) // portable read (v1.183)
    : (typeof fetch === 'function'
      ? fetch(url).then(function (r) { return r.text(); })
      : Promise.reject(new Error('no fetch')));
  _svgTextCache[url] = promise;
  promise.catch(function () { if (_svgTextCache[url] === promise) delete _svgTextCache[url]; });
  return promise;
}

function getSvg(url) {
  if (_svgCache[url]) return _svgCache[url];
  var promise = getSvgText(url).then(parseSvg);
  _svgCache[url] = promise;
  promise.catch(function () { if (_svgCache[url] === promise) delete _svgCache[url]; });
  return promise;
}

// ── self-contained hrefs ─────────────────────────────────────────────────────
// Every <image> on the wall carries its own bytes as a data: URL. A blob: URL is
// left alone (the web shell inlines those when it writes a file); a catalog path
// or a remote url is read once through host.assets.bytes and inlined, so an
// exported .svg opens anywhere and resvg can draw it with no network.

function bytesToBase64(bytes) {
  var bin = '', CH = 0x8000;
  for (var i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  }
  return btoa(bin);
}

// An SVG document as a base64 data: URL. Base64 rather than percent-encoding,
// because every SVG renderer the wall reaches (browsers, resvg) reads it.
function svgDataUrl(text) {
  var bytes = typeof TextEncoder !== 'undefined'
    ? new TextEncoder().encode(text)
    : new Uint8Array(unescape(encodeURIComponent(text)).split('').map(function (c) { return c.charCodeAt(0); }));
  return 'data:image/svg+xml;base64,' + bytesToBase64(bytes);
}

// MIME type from the leading bytes, never from a file name.
function sniffMime(b, isSvg) {
  if (isSvg) return 'image/svg+xml';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45) return 'image/webp';
  if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return 'image/avif';
  var head = '';
  for (var i = 0; i < Math.min(b.length, 256); i++) head += String.fromCharCode(b[i]);
  return /<svg[\s>]/i.test(head) ? 'image/svg+xml' : 'application/octet-stream';
}

function embedHref(url, isSvg) {
  if (!url || /^(data|blob):/i.test(url)) return Promise.resolve(url);
  if (_embedCache[url]) return _embedCache[url];
  var promise = (host.assets && host.assets.bytes)
    ? host.assets.bytes(url).then(function (b) {
      return 'data:' + sniffMime(b, isSvg) + ';base64,' + bytesToBase64(b);
    })
    : Promise.resolve(url);
  promise = promise.catch(function () { return url; });   // keep the url; the shell may still read it
  _embedCache[url] = promise;
  return promise;
}

// ── SVG trim: rewrite the root viewBox to the content box ────────────────────
// The vector counterpart of getTrimmedRaster: no tracing, no rasterising - the
// artwork's markup is untouched and keeps its full colour; only the root tag's
// viewBox moves (and width/height drop, so the new box IS the intrinsic aspect).

// The root <svg> tag's authored box: viewBox if present, else width/height as
// `0 0 w h`. Textual on purpose (no DOMParser round-trip for a display path).
function svgRootBox(text) {
  var m = /<svg\b[^>]*>/i.exec(text);
  if (!m) return null;
  var tag = m[0];
  var vb = /\bviewBox\s*=\s*["']([^"']*)["']/i.exec(tag);
  if (vb) {
    var p = vb[1].trim().split(/[\s,]+/).map(Number);
    if (p.length === 4 && p.every(isFinite) && p[2] > 0 && p[3] > 0) {
      return { x: p[0], y: p[1], w: p[2], h: p[3] };
    }
  }
  function dim(attr) {
    var d = new RegExp('\\b' + attr + '\\s*=\\s*["\']([^"\']*)["\']', 'i').exec(tag);
    return d ? svgDim(d[1]) : 0;
  }
  var w = dim('width'), h = dim('height');
  return (w > 0 && h > 0) ? { x: 0, y: 0, w: w, h: h } : null;
}

// Map a content box measured as FRACTIONS of the decoded bitmap back into the
// SVG's own viewBox units. The decode renders the viewBox into the bitmap with
// preserveAspectRatio "meet" (centred), so when the root width/height aspect
// disagrees with the viewBox the bitmap letterboxes - undo that transform rather
// than assuming a linear map. Returns a slightly OUTWARD-rounded box (one sample
// cell each side, mirroring getTrimmedRaster) clamped to the viewBox.
function svgContentBox(box, root, imgW, imgH) {
  var scale = Math.min(imgW / root.w, imgH / root.h);
  if (!isFinite(scale) || scale <= 0) return null;
  var offX = (imgW - root.w * scale) / 2;
  var offY = (imgH - root.h * scale) / 2;
  var pad = Math.max(root.w, root.h) / 96;      // ~one measureContent sample cell
  var x0 = root.x + (box.fx * imgW - offX) / scale - pad;
  var y0 = root.y + (box.fy * imgH - offY) / scale - pad;
  var x1 = root.x + ((box.fx + box.fw) * imgW - offX) / scale + pad;
  var y1 = root.y + ((box.fy + box.fh) * imgH - offY) / scale + pad;
  x0 = clamp(x0, root.x, root.x + root.w); y0 = clamp(y0, root.y, root.y + root.h);
  x1 = clamp(x1, x0, root.x + root.w); y1 = clamp(y1, y0, root.y + root.h);
  var w = x1 - x0, h = y1 - y0;
  return (w > 0 && h > 0) ? { x: x0, y: y0, w: w, h: h } : null;
}

// An SVG logo, trimmed to its measured content box, as a data URL (or the
// original url when already tight, unmeasurable, or on failure). `box` is the
// measureContent result for this url; `img` the decoded bitmap it was measured
// on. Cached per url like _cropCache.
function getTrimmedSvg(url, img, box) {
  if (_svgTrimCache[url] !== undefined) return Promise.resolve(_svgTrimCache[url]);
  if (!box) return Promise.resolve(url);
  // Already tight - same guard as the raster path: rewriting buys nothing.
  if (box.fx <= 0.012 && box.fy <= 0.012 && box.fw >= 0.976 && box.fh >= 0.976) {
    _svgTrimCache[url] = url; return Promise.resolve(url);
  }
  return getSvgText(url).then(function (text) {
    var root = svgRootBox(text);
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var content = root && iw && ih ? svgContentBox(box, root, iw, ih) : null;
    if (!content) { _svgTrimCache[url] = url; return url; }
    var m = /<svg\b[^>]*>/i.exec(text);
    var tag = m[0];
    var vbVal = f2(content.x) + ' ' + f2(content.y) + ' ' + f2(content.w) + ' ' + f2(content.h);
    // width/height go too: left in place they would fight the new viewBox's
    // aspect and letterbox the margins straight back in.
    var newTag = tag
      .replace(/\s(width|height)\s*=\s*"[^"]*"/gi, '')
      .replace(/\s(width|height)\s*=\s*'[^']*'/gi, '');
    newTag = /\bviewBox\s*=/i.test(newTag)
      ? newTag.replace(/\bviewBox\s*=\s*"[^"]*"/i, 'viewBox="' + vbVal + '"')
              .replace(/\bviewBox\s*=\s*'[^']*'/i, 'viewBox="' + vbVal + '"')
      : newTag.replace(/<svg\b/i, '<svg viewBox="' + vbVal + '"');
    var out = svgDataUrl(text.slice(0, m.index) + newTag + text.slice(m.index + tag.length));
    _svgTrimCache[url] = out;
    return out;
  }).catch(function () { _svgTrimCache[url] = url; return url; });
}

// ── raster → vector tracing ──────────────────────────────────────────────────
// Turn a logo's 1-bit ink mask into smooth filled paths rather than a grid of
// rectangles (which scales up looking pixelated): marching-squares boundary
// extraction → Douglas–Peucker simplification → corner-aware cubic-Bézier
// fitting. Output is real M / L / C / Z path data, with holes handled by
// even-odd fill - so it stays crisp at any size.

// Threshold the sampled image into a 1-bit ink mask (1 = ink). Only the artwork can
// become ink: transparent pixels never do, and on an opaque flat background, pixels
// matching that background colour never do either - so a logo delivered on a solid
// tile (white, black or a brand colour) traces to its mark, never a filled square.
function binarize(img, cols, rows, cutoff, invert, bgOpaque, bg) {
  var g = sampleRGBA(img, cols, rows);
  if (!g) return null;
  var lum = g.lum, alpha = g.alpha, r = g.r, gg = g.g, b = g.b;
  var mask = new Uint8Array(cols * rows);
  for (var i = 0; i < mask.length; i++) {
    var content;
    if (alpha[i] < 128) content = false;            // (near-)transparent → background
    else if (bgOpaque) {
      var dr = r[i] - bg[0], dg = gg[i] - bg[1], db = b[i] - bg[2];
      content = (dr * dr + dg * dg + db * db) > 1200; // differs from the flat background
    } else content = true;
    if (!content) { mask[i] = 0; continue; }
    var dark = lum[i] < cutoff;             // ink where darker than the cut-off
    mask[i] = (invert ? !dark : dark) ? 1 : 0;
  }
  return despeckle(mask, cols, rows);
}

// One 3×3 majority pass over the 1-bit mask: an isolated ink cell (≤1 ink
// neighbour) is noise from JPEG artefacts / dithering and is cleared; a pinhole
// (≥7 ink neighbours) is filled. Slide-screenshot logos arrive full of exactly
// this salt-and-pepper, and beyond the specks themselves it starves the contour
// tracer of the corner-touching junctions that chain into tangled rings.
function despeckle(mask, cols, rows) {
  var out = new Uint8Array(mask);
  for (var y = 0; y < rows; y++) {
    for (var x = 0; x < cols; x++) {
      var i = y * cols + x, n = 0;
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          var xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < cols && yy < rows && mask[yy * cols + xx]) n++;
        }
      }
      if (mask[i] && n <= 1) out[i] = 0;
      else if (!mask[i] && n >= 7) out[i] = 1;
    }
  }
  return out;
}

// Follow every ink/non-ink boundary into closed loops of integer grid corners.
// One directed unit edge per ink-cell side that faces a non-ink cell (or the
// image edge); edges chain head-to-tail into closed rings - outer outlines and
// holes alike (even-odd fill sorts out which is which).
function traceContours(mask, cols, rows) {
  function ink(cx, cy) {
    return (cx < 0 || cy < 0 || cx >= cols || cy >= rows) ? 0 : mask[cy * cols + cx];
  }
  var edges = new Map();                    // "x,y" → [endKey, ...]
  function add(x1, y1, x2, y2) {
    var k = x1 + ',' + y1, a = edges.get(k);
    if (!a) { a = []; edges.set(k, a); }
    a.push(x2 + ',' + y2);
  }
  for (var cy = 0; cy < rows; cy++) {
    for (var cx = 0; cx < cols; cx++) {
      if (!mask[cy * cols + cx]) continue;
      if (!ink(cx, cy - 1)) add(cx + 1, cy, cx, cy);            // top
      if (!ink(cx, cy + 1)) add(cx, cy + 1, cx + 1, cy + 1);    // bottom
      if (!ink(cx - 1, cy)) add(cx, cy, cx, cy + 1);            // left
      if (!ink(cx + 1, cy)) add(cx + 1, cy + 1, cx + 1, cy);    // right
    }
  }
  // Every edge keeps ink on its LEFT (y-down coords). At a checkerboard corner -
  // two ink cells touching diagonally - FOUR edges meet at one point, and taking
  // an arbitrary continuation chains the two distinct rings into a self-crossing
  // figure-eight that fills as slivers. Preferring the sharpest LEFT turn
  // relative to the incoming direction hugs the ink region, so each ring closes
  // on itself and the two touching shapes come out as two clean rings.
  function pop(fromKey, inDx, inDy) {
    var a = edges.get(fromKey);
    if (!a || !a.length) return null;
    var pick = a.length - 1;
    if (a.length > 1 && (inDx || inDy)) {
      var f = fromKey.split(','), fx = +f[0], fy = +f[1], best = -Infinity;
      for (var i = 0; i < a.length; i++) {
        var t = a[i].split(','), dx = +t[0] - fx, dy = +t[1] - fy;
        // Score turns leftmost-first. With y-down coords and ink on the left,
        // the left-hand side of (dx,dy) is (dy,-dx), so a LEFT turn has
        // cross = inDx*dy - inDy*dx < 0 (single-cell walk: west→south = -1).
        // Straight beats right; a U-turn scores worst.
        var cross = inDx * dy - inDy * dx, dot = inDx * dx + inDy * dy;
        var score = cross < 0 ? 2 : (cross === 0 ? (dot > 0 ? 1 : -2) : 0);
        if (score > best) { best = score; pick = i; }
      }
    }
    var to = a.splice(pick, 1)[0];
    if (!a.length) edges.delete(fromKey);
    return to;
  }
  var loops = [], keys = Array.from(edges.keys()), maxSteps = cols * rows * 4 + 32;
  for (var ki = 0; ki < keys.length; ki++) {
    var startKey = keys[ki];
    while (edges.has(startKey)) {
      var loop = [], cur = startKey, steps = 0, closed = false, pdx = 0, pdy = 0;
      while (cur && steps++ < maxSteps) {
        var c = cur.split(',');
        loop.push({ x: +c[0], y: +c[1] });
        var nxt = pop(cur, pdx, pdy);
        if (!nxt) break;                                  // dead-end: drop this chain
        var nc = nxt.split(',');
        pdx = +nc[0] - loop[loop.length - 1].x;
        pdy = +nc[1] - loop[loop.length - 1].y;
        if (nxt === startKey) { closed = true; break; }   // ring closed
        cur = nxt;
      }
      if (closed && loop.length >= 3) loops.push(loop);   // only keep proper rings
    }
  }
  return loops;
}

// Signed area (shoelace); magnitude is used to drop specks.
function polyArea(pts) {
  var a = 0;
  for (var i = 0, n = pts.length; i < n; i++) {
    var p = pts[i], q = pts[(i + 1) % n];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

// Ramer–Douglas–Peucker over an index range [lo, hi] of a ring (hi read mod n,
// so a range can wrap past the end). Marks kept indices in `keep`.
function rdpRange(pts, lo, hi, eps, keep) {
  var n = pts.length, stack = [[lo, hi]];
  while (stack.length) {
    var s = stack.pop(), a = s[0], b = s[1];
    if (b - a < 2) continue;
    var A = pts[a % n], B = pts[b % n];
    var dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
    var maxD = -1, idx = -1;
    for (var i = a + 1; i < b; i++) {
      var P = pts[i % n];
      var d = Math.abs((P.x - A.x) * dy - (P.y - A.y) * dx) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > eps && idx > -1) { keep[idx % n] = 1; stack.push([a, idx], [idx, b]); }
  }
}

// Ramer–Douglas–Peucker on a closed ring. Anchored at pts[0] AND the point
// farthest from it, so neither RDP baseline is zero-length (a single-point
// closure would collapse the whole ring).
function simplifyClosed(pts, eps) {
  var n = pts.length;
  if (n < 4) return pts.slice();
  var far = 0, maxd = -1;
  for (var i = 1; i < n; i++) {
    var ex = pts[i].x - pts[0].x, ey = pts[i].y - pts[0].y, dd = ex * ex + ey * ey;
    if (dd > maxd) { maxd = dd; far = i; }
  }
  var keep = new Uint8Array(n);
  keep[0] = 1; keep[far] = 1;
  rdpRange(pts, 0, far, eps, keep);         // pts[0] … pts[far]
  rdpRange(pts, far, n, eps, keep);         // pts[far] … pts[0] (wraps)
  var out = [];
  for (var j = 0; j < n; j++) if (keep[j]) out.push(pts[j]);
  return out;
}

// A closed ring of points → smooth path. Interior vertices become cubic Béziers
// (Catmull-Rom handles); a vertex whose turn is sharper than the corner cut-off
// stays crisp (handles zeroed / straight line). Emits M, C, L and Z.
function ringPath(pts, cornerCos) {
  var n = pts.length;
  var d = 'M' + f2(pts[0].x) + ' ' + f2(pts[0].y);
  if (n < 3) {
    for (var t = 1; t < n; t++) d += 'L' + f2(pts[t].x) + ' ' + f2(pts[t].y);
    return d + 'Z';
  }
  var corner = new Uint8Array(n);
  for (var i = 0; i < n; i++) {
    var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    var ax = p1.x - p0.x, ay = p1.y - p0.y, bx = p2.x - p1.x, by = p2.y - p1.y;
    var la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
    corner[i] = ((ax * bx + ay * by) / (la * lb)) < cornerCos ? 1 : 0;
  }
  var K = 1 / 6;
  for (var s = 0; s < n; s++) {
    var i0 = (s - 1 + n) % n, i1 = s, i2 = (s + 1) % n, i3 = (s + 2) % n;
    var P0 = pts[i0], P1 = pts[i1], P2 = pts[i2], P3 = pts[i3];
    if (corner[i1] && corner[i2]) { d += 'L' + f2(P2.x) + ' ' + f2(P2.y); continue; }
    var c1x = corner[i1] ? P1.x : P1.x + (P2.x - P0.x) * K;
    var c1y = corner[i1] ? P1.y : P1.y + (P2.y - P0.y) * K;
    var c2x = corner[i2] ? P2.x : P2.x - (P3.x - P1.x) * K;
    var c2y = corner[i2] ? P2.y : P2.y - (P3.y - P1.y) * K;
    d += 'C' + f2(c1x) + ' ' + f2(c1y) + ' ' + f2(c2x) + ' ' + f2(c2y) + ' ' + f2(P2.x) + ' ' + f2(P2.y);
  }
  return d + 'Z';
}

// Trace one logo to smooth vector path data in grid-unit coords. Cached on every
// input that changes the geometry (scale / opacity don't, so they never bust it).
function traceLogo(url, img, detail, cutoff, invert, eps, cornerCos) {
  var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;
  // Sampling grid keeps the logo's own aspect. Longest edge = Detail as a FLOOR,
  // then supersampled up towards 2× the source's own resolution (capped): the
  // smoothing-interpolated resample puts real gradients under the threshold, so
  // the traced boundary lands between source pixels instead of on them. Detail
  // stays the coarseness the user asked for - see the eps rescale below.
  var edge = Math.max(detail, Math.min(TRACE_SUPERSAMPLE * Math.max(iw, ih), TRACE_MAX_EDGE));
  var cols, rows;
  if (iw >= ih) { cols = edge; rows = Math.max(1, Math.round(edge * ih / iw)); }
  else { rows = edge; cols = Math.max(1, Math.round(edge * iw / ih)); }
  if (cols * rows > MAX_CELLS_PER_LOGO) {
    var k = Math.sqrt(MAX_CELLS_PER_LOGO / (cols * rows));
    cols = Math.max(1, Math.floor(cols * k));
    rows = Math.max(1, Math.floor(rows * k));
  }
  // eps is authored in Detail-grid pixels; the supersampled grid is finer, so
  // scale it up with the grid - but by the SQUARE ROOT, capped at 2×. A linear
  // scale at a low Detail (grid 800 over detail 80 → 10×) inflates eps past the
  // letterforms themselves and Douglas–Peucker collapses every ring to slivers;
  // the softened scale keeps Smoothing meaningful without ever destroying shapes.
  var epsEff = eps * Math.min(2, Math.sqrt(Math.max(cols, rows) / detail));

  var key = url + '|' + cols + 'x' + rows + '|' + cutoff + '|' + (invert ? 1 : 0)
    + '|' + f2(epsEff) + '|' + f2(cornerCos);
  if (_traceCache[key]) return _traceCache[key];

  // Drop the background (transparent, or a flat opaque tile) so it never traces as a
  // filled square. The reference comes from measureContent, cached per url.
  var mc = measureContent(url, img);
  var mask = binarize(img, cols, rows, cutoff, invert, mc ? mc.bgOpaque : false, mc ? mc.bg : [0, 0, 0]);
  if (!mask) return null;
  var loops = traceContours(mask, cols, rows);
  // Speck floor scales with grid resolution so low-detail logos don't lose small
  // but real marks (dots, diacritics, ™) while high-detail still drops noise.
  var minArea = Math.max(0.6, cols / 200 * 1.5);
  var d = '';
  for (var li = 0; li < loops.length; li++) {
    var simp = simplifyClosed(loops[li], epsEff);
    if (simp.length < 3 || Math.abs(polyArea(simp)) < minArea) continue;
    d += ringPath(simp, cornerCos);
  }

  var out = { d: d, cols: cols, rows: rows };
  _traceCache[key] = out;
  return out;
}

// Drop cached images/traces for logos no longer on the wall, so a long session of
// adding/replacing logos doesn't accumulate decoded bitmaps for stale blob URLs.
function pruneCaches(activeUrls) {
  var keep = {};
  activeUrls.forEach(function (u) { if (u) keep[u] = true; });
  Object.keys(_imgCache).forEach(function (u) { if (!keep[u]) delete _imgCache[u]; });
  Object.keys(_boxCache).forEach(function (u) { if (!keep[u]) delete _boxCache[u]; });
  Object.keys(_svgCache).forEach(function (u) { if (!keep[u]) delete _svgCache[u]; });
  Object.keys(_svgTextCache).forEach(function (u) { if (!keep[u]) delete _svgTextCache[u]; });
  Object.keys(_svgTrimCache).forEach(function (u) { if (!keep[u]) delete _svgTrimCache[u]; });
  Object.keys(_embedCache).forEach(function (u) { if (!keep[u]) delete _embedCache[u]; });
  Object.keys(_cropCache).forEach(function (k) {
    var u = k.slice(0, k.lastIndexOf('|k'));      // keys are "<url>|k0" / "<url>|k1"
    if (!keep[u]) delete _cropCache[k];
  });
  Object.keys(_traceCache).forEach(function (k) {
    var u = k.slice(0, k.indexOf('|'));
    if (!keep[u]) delete _traceCache[k];
  });
}

// ── compose the vector wall ──────────────────────────────────────────────────

// Resolve one logo's tracing parameters from threshold (1–99), invert, detail and
// smoothing. Smoothing → simplification tolerance + the angle past which a vertex
// stays a hard corner. Low: faithful, near-polygonal, every turn kept crisp. High:
// flowing curves, only steep turns survive as corners. Used for the wall-wide
// defaults and, per logo, when a block opts into its own "tune" settings.
function traceParams(threshold, invert, detail, smoothing) {
  var sm = clamp(num(smoothing, 60), 0, 100) / 100;
  return {
    cutoff: clamp(num(threshold, 55), 1, 99) / 100 * 255,
    invert: Boolean(invert),
    detail: clamp(Math.round(num(detail, 200)), 24, 600),
    eps: 0.4 + sm * 1.8,
    cornerCos: 0.92 - sm * 1.25,
  };
}

// Build the one-ink vector for ONE vectorised logo: { vb, inner }, the viewBox and
// the markup a nested <svg> draws (placeCell positions it in the logo's box with
// preserveAspectRatio "xMidYMid meet", exactly like the image it replaces). The
// viewBox is the logo's own content box (margins trimmed), so huge, tiny, tightly-
// or loosely-cropped logos all fill their cell consistently. A raster logo is
// thresholded + contour-traced; an SVG logo is inlined verbatim and recoloured.
// Returns null when it can't be produced (the caller then keeps the image):
// tracing an image needs a canvas, recolouring an SVG needs only an XML parser.
async function buildVectorLogo(it, ink, globalTP) {
  function wrap(vbx, vby, vbw, vbh, inner) {
    return { vb: { x: vbx, y: vby, w: vbw, h: vbh }, inner: inner };
  }

  if (it.isSvg) {
    var svg = await getSvg(it.url).catch(function () { return null; });
    if (!svg || !svg.inner) return null;
    // Match the bounds the full-colour image presents so toggling "Render as
    // vector" only swaps the paint, never the size: with trimming on that's the
    // measured content box mapped into viewBox units (the same box the trimmed
    // image's rewritten viewBox frames), with it off the authored viewBox.
    // `color` carries the ink so stroke="currentColor" line art inks.
    var vb = { x: svg.vbx, y: svg.vby, w: svg.vbw, h: svg.vbh };
    if (it.trim && canPixels()) {
      var simg = await getImage(it.url).catch(function () { return null; });
      var sbox = simg ? measureContent(it.url, simg) : null;
      var siw = simg ? (simg.naturalWidth || simg.width) : 0;
      var sih = simg ? (simg.naturalHeight || simg.height) : 0;
      var tight = sbox && siw && sih ? svgContentBox(sbox, vb, siw, sih) : null;
      if (tight) vb = tight;
    }
    return wrap(vb.x, vb.y, vb.w, vb.h,
      '<g fill="' + esc(ink) + '" color="' + esc(ink) + '">' + svg.inner + '</g>');
  }

  if (!canPixels()) return null;
  var img = await getImage(it.url).catch(function () { return null; });
  if (!img) return null;
  var box = measureContent(it.url, img) || { fx: 0, fy: 0, fw: 1, fh: 1, contentLum: 0 };
  var tp = it.tune ? traceParams(it.oThreshold, it.oInvert, it.oDetail, it.oSmoothing) : globalTP;
  // Per-logo invert. A tuned logo obeys its own switch exactly. Everyone else is
  // auto-detected from mean artwork brightness - a white/reversed mark inverts, a
  // dark mark doesn't - and when that reading is CONFIDENT (well clear of the
  // cut-off) it beats the wall-wide Invert: one global toggle must not silently
  // hollow out every dark-on-white logo in a mixed set (each traces to just its
  // antialiasing halo). The global switch decides only the ambiguous band.
  var inv;
  if (it.tune) {
    inv = tp.invert;
  } else {
    var auto = box.contentLum != null && box.contentLum > tp.cutoff;
    var confident = box.contentLum != null && Math.abs(box.contentLum - tp.cutoff) > 25;
    inv = confident ? auto : tp.invert;
  }
  var tr = traceLogo(it.url, img, tp.detail, tp.cutoff, inv, tp.eps, tp.cornerCos);
  if (!tr || !tr.d) return null;
  // Frame the content box when trimming (matching the cropped image), the whole
  // grid when not (matching the untrimmed image).
  var bx = it.trim ? box.fx * tr.cols : 0, by = it.trim ? box.fy * tr.rows : 0;
  var bw = Math.max(1e-3, (it.trim ? box.fw : 1) * tr.cols);
  var bh = Math.max(1e-3, (it.trim ? box.fh : 1) * tr.rows);
  // Ink on the path itself so the PDF path-walker (which reads the fill attribute) inks
  // it too rather than falling back to black.
  return wrap(bx, by, bw, bh, '<path fill="' + esc(ink) + '" fill-rule="evenodd" d="' + tr.d + '"/>');
}

// Build the per-logo render list: url, name, opacity, filter, vector-ness, and an
// effective size%. With "Balance sizes" on (the default), each size folds in an
// optical-weight factor - heavier logos shrink, lighter ones grow - normalised
// around the set's geometric-mean weight, so the wall reads as evenly weighted.
// The block's own Size % rides on top as a manual nudge.
function parseGroundsList(raw) {
  if (Array.isArray(raw)) {
    return raw.map(function (g) { return typeof g === 'string' ? g.trim().toLowerCase() : ''; }).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(/[\s,]+/).map(function (g) { return g.trim().toLowerCase(); }).filter(Boolean);
  }
  return [];
}

async function relationGroundsMap() {
  var map = {};
  if (!host.tokens || typeof host.tokens.snapshot !== 'function') return map;
  try {
    var snap = await host.tokens.snapshot();
    var doc = snap && snap.document;
    var ext = doc && typeof doc === 'object' && doc.$extensions && doc.$extensions['com.suse.lolly'];
    var relations = ext && Array.isArray(ext.relations) ? ext.relations : [];
    for (var i = 0; i < relations.length; i++) {
      var rel = relations[i];
      var marks = rel && Array.isArray(rel.marks) ? rel.marks : [];
      for (var j = 0; j < marks.length; j++) {
        var mark = marks[j];
        if (!mark || typeof mark.asset !== 'string' || !Array.isArray(mark.grounds)) continue;
        var base = mark.asset.replace(/\?.*$/, '').trim();
        if (base && !map[base]) map[base] = parseGroundsList(mark.grounds);
      }
    }
  } catch (_) {}
  return map;
}

function colorLuminance(css) {
  if (typeof css !== 'string') return 1;
  var s = css.trim();
  var r = 255, g = 255, b = 255;
  if (/^#[0-9a-f]{3}$/i.test(s)) {
    r = parseInt(s[1] + s[1], 16); g = parseInt(s[2] + s[2], 16); b = parseInt(s[3] + s[3], 16);
  } else if (/^#[0-9a-f]{6}$/i.test(s)) {
    r = parseInt(s.slice(1, 3), 16); g = parseInt(s.slice(3, 5), 16); b = parseInt(s.slice(5, 7), 16);
  } else {
    var m = /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)/i.exec(s);
    if (m) { r = Number(m[1]); g = Number(m[2]); b = Number(m[3]); }
  }
  function lin(c) { var v = c / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

async function buildItems(inputs, balance, trim, vectorizeAll) {
  var logos = Array.isArray(inputs.logos) ? inputs.logos : [];
  var items = logos.map(function (b, i) {
    var ref = b && b.logo;
    var s = clamp(num(b && b.scale, 100), 5, 400);
    var url = ref && ref.url ? ref.url : '';
    var assetId = ref && typeof ref.id === 'string' ? ref.id.replace(/\?.*$/, '').trim() : '';
    return {
      index: i,
      url: url,
      displayUrl: url,                          // full-colour <image> href; content-trimmed below
      assetId: assetId,
      grounds: parseGroundsList(b && b.grounds),
      plateColor: null,
      name: ref && ref.meta && ref.meta.name ? ref.meta.name : '',
      isSvg: !!(ref && (ref.type === 'vector' || ref.format === 'svg')),
      // "Render as vector": the wall-wide toggle, or this logo's own.
      vectorize: vectorizeAll || flag(b && b.vectorize),
      trim: trim,                               // margins trimmed (wall-wide toggle)
      opacity: clamp(num(b && b.opacity, 1), 0, 1),
      filter: (b && b.filter) || 'none',
      scale: s,
      pmul: presenceMul(b && b.presence),       // Presence tier → size multiplier
      size: s,
      tier: tierName(b && b.tier),              // sponsor level: groups the wall
      // Per-logo vector overrides (only applied when `tune` is on; see buildVectorLogo).
      tune: flag(b && b.tune),
      oThreshold: clamp(num(b && b.threshold, 55), 1, 99),
      oInvert: flag(b && b.invert),
      oDetail: clamp(Math.round(num(b && b.detail, 200)), 24, 360),
      oSmoothing: clamp(num(b && b.smoothing, 60), 0, 100),
    };
  });

  var withImage = items.filter(function (it) { return it.url; });
  var knockout = inputs.knockout !== false;     // white-box removal, default on
  // No canvas here: say which steps are skipped rather than failing the wall.
  if (!canPixels() && withImage.length) {
    if (trim) warnOnce('trim', 'Trim margins needs pixel access, which this shell does not have, so each logo keeps its own margins.');
    if (trim && knockout && withImage.some(function (it) { return !it.isSvg; })) {
      warnOnce('knockout', 'Remove white backgrounds needs pixel access, which this shell does not have, so image logos keep any white box.');
    }
    if (balance && withImage.length >= 2) warnOnce('balance', 'Balance sizes needs pixel access, which this shell does not have, so logos are sized by Size % and Presence only.');
  }

  // Trim every logo to its content box (margins removed) so each image fills its
  // cell by its ARTWORK, not by however generously the file was cropped - and so
  // toggling "Render as vector" never changes the apparent size. A raster is
  // canvas-cropped; an SVG gets its root viewBox rewritten to the same measured
  // box (no rasterising, no tracing - still vector, still full colour). Both need
  // a canvas for the measurement; without one the original src is kept.
  if (trim && canPixels()) {
    await Promise.all(items.map(async function (it) {
      if (!it.url) return;
      var img = await getImage(it.url).catch(function () { return null; });
      if (!img) return;
      var box = measureContent(it.url, img);
      it.displayUrl = it.isSvg
        ? await getTrimmedSvg(it.url, img, box)
        : getTrimmedRaster(it.url, img, box, knockout);
    }));
  }

  // Optical-weight balancing (default on): equalise each logo's footprint so the wall
  // reads evenly. Computed per logo, keyed by its index; logos without an image (or
  // when there are too few to balance, or headless) get a neutral factor of 1.
  var factors = {};
  if (balance && canPixels()) {
    var withUrl = items.filter(function (it) { return it.url; });
    if (withUrl.length >= 2) {
      var imgs = await Promise.all(withUrl.map(function (it) {
        return getImage(it.url).catch(function () { return null; });
      }));
      var dens = [];
      for (var i = 0; i < withUrl.length; i++) {
        var box = imgs[i] ? measureContent(withUrl[i].url, imgs[i]) : null;
        // Weight is the artwork's footprint over its bounding square (any colour), so a
        // sparse mark is "light" and a solid one "heavy" regardless of margin, colour or
        // invert. Floor it so a near-empty logo still counts as light and grows.
        var den = (box && box.weight != null) ? Math.max(box.weight, 0.01) : null;
        withUrl[i]._den = den;
        if (den) dens.push(den);
      }
      if (dens.length >= 2) {
        // Reference = MEDIAN weight, so one mis-measured logo can't drag the whole wall
        // the way a geometric mean would.
        dens.sort(function (a, b) { return a - b; });
        var mid = dens.length >> 1;
        var refDen = dens.length % 2 ? dens[mid] : (dens[mid - 1] + dens[mid]) / 2;
        // Exponent 0.35, not 0.5: 0.5 equalises ink AREA exactly, which blows a
        // sparse wordmark up until it spills its cell (the eye already reads text
        // bigger than its ink). 0.35 sits between equal-area and equal-box -
        // sparse marks still grow, dense tiles still shrink, nobody dominates.
        // The clamp keeps a pathological measurement inside the cell + gap.
        withUrl.forEach(function (it) {
          factors[it.index] = it._den ? clamp(Math.pow(refDen / it._den, 0.35), 0.6, 1.5) : 1;
        });
      }
      withUrl.forEach(function (it) { delete it._den; });
    }
  }

  // Final size = manual Size % × balance factor × Presence tier. Presence always
  // applies (independent of balancing), so a tier biases the logo either way.
  items.forEach(function (it) {
    var f = factors[it.index] != null ? factors[it.index] : 1;
    it.size = clamp(it.scale * f * it.pmul, 5, 600);
  });
  return items;
}

// ── layout: every box in wall pixels ─────────────────────────────────────────
// Each layout returns [{ it, cell: { x, y, w, h } }]. The logo's own box is then
// size% of its cell on both axes, centred, and free to spill past the cell into
// the gap (the old grid's overflow: visible). Every layout takes the frame F
// ({ W, H }) it fills: the canvas's (canvasFrame), or an export's (exportFrame).

function logoBox(it, cell) {
  var w = cell.w * it.size / 100, h = cell.h * it.size / 100;
  return { x: cell.x + (cell.w - w) / 2, y: cell.y + (cell.h - h) / 2, w: w, h: h };
}

// The untiered wall: the CSS grid the template used before 1.5.0, reproduced.
// `repeat(cols, minmax(0, 1fr))` columns, equal `1fr` rows stretched to fill the
// height, gaps between, padding around, filled row by row from the left.
function layoutGrid(items, o, F) {
  var n = items.length, rows = Math.max(1, Math.ceil(n / o.cols));
  var cw = Math.max(0, (F.W - 2 * o.padX - (o.cols - 1) * o.gapX) / o.cols);
  var ch = Math.max(0, (F.H - 2 * o.padY - (rows - 1) * o.gapY) / rows);
  return items.map(function (it, i) {
    var c = i % o.cols, r = Math.floor(i / o.cols);
    return { it: it, cell: { x: o.padX + c * (cw + o.gapX), y: o.padY + r * (ch + o.gapY), w: cw, h: ch } };
  });
}

// Step & repeat: the press-wall treatment, where the whole logo set cycles to fill
// rows × columns. 'grid' stacks rows squarely; 'brick' offsets alternate rows by
// half a cell (offset rows carry one extra cell so both cropped edges stay
// filled); 'checker' leaves alternating cells empty so the logos stagger
// diagonally with air between them. Every copy is the SAME item buildItems
// produced, so balance, presence, trims and vector ink apply to every copy. The
// template clips the backdrop at the padding edge (wallClip).
//
// Every row's cells are the same size. Before 1.6.0 an offset brick row kept a
// quirk of the old flex rows, cells shared out over a row widened by its offset,
// so those rows drew their logos about 14% larger than the rows between them.
function layoutRepeat(items, o, mode, rowsN, F) {
  var innerW = Math.max(0, F.W - 2 * o.padX), innerH = Math.max(0, F.H - 2 * o.padY);
  var cw = Math.max(0, (innerW - (o.cols - 1) * o.gapX) / o.cols);
  var rh = Math.max(0, (innerH - (rowsN - 1) * o.gapY) / rowsN);
  var shift = (cw + o.gapX) / 2;
  var out = [], k = 0;
  for (var r = 0; r < rowsN; r++) {
    var offset = mode === 'brick' && (r % 2) === 1;
    var count = o.cols + (offset ? 1 : 0);
    var x0 = o.padX - (offset ? shift : 0), y = o.padY + r * (rh + o.gapY);
    for (var c = 0; c < count; c++) {
      if (mode === 'checker' && ((r + c) % 2) === 1) continue;
      var it = items[k % items.length];
      k++;
      out.push({ it: it, cell: { x: x0 + c * (cw + o.gapX), y: y, w: cw, h: rh } });
    }
  }
  return out;
}

// Parse an ordered presence tier table (plan 386 M8) from either a `tool-table`
// rule (`parameters.table === 'presence'`) or `$extensions['com.suse.lolly'].tiers`.
// Returns null when absent or invalid so walls without a table stay byte-identical.
function tierMinPx(minSize) {
  if (!minSize || typeof minSize !== 'object') return 0;
  var floor = 0;
  var units = { px: 1, pt: 96 / 72, mm: 96 / 25.4 };
  for (var u in units) {
    var v = minSize[u];
    if (typeof v === 'number' && isFinite(v) && v > 0) {
      var px = v * units[u];
      if (px > floor) floor = px;
    }
  }
  return floor;
}

function parsePresenceRows(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 16) return null;
  var out = [], seen = {};
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || typeof row !== 'object') return null;
    var p = row.presence;
    if (typeof p !== 'number' || !isFinite(p) || p <= 0 || p > 1) return null;
    var label = typeof row.label === 'string' && row.label.trim()
      ? tierName(row.label)
      : (typeof row.tier === 'string' && row.tier.trim()
        ? tierName(row.tier)
        : (typeof row.id === 'string' && row.id.trim() ? tierName(row.id) : ''));
    var id = typeof row.id === 'string' && row.id.trim()
      ? tierName(row.id)
      : (label ? label.toLowerCase().replace(/\s+/g, '-') : '');
    if (!id || !label) return null;
    var key = id.toLowerCase();
    if (seen[key]) return null;
    seen[key] = true;
    out.push({ id: id, label: label, presence: p, minSizePx: tierMinPx(row.minSize) });
  }
  return out.length ? out : null;
}

async function activePresenceTiers() {
  if (host.tokens && typeof host.tokens.rules === 'function') {
    try {
      var rules = await host.tokens.rules({ kind: 'tool-table', toolId: 'logo-wall' });
      if (Array.isArray(rules)) {
        for (var i = 0; i < rules.length; i++) {
          var r = rules[i];
          if (r && r.parameters && r.parameters.table === 'presence') {
            var parsed = parsePresenceRows(r.parameters.rows);
            if (parsed) return parsed;
          }
        }
      }
    } catch (_) {}
  }
  if (host.tokens && typeof host.tokens.snapshot === 'function') {
    try {
      var snap = await host.tokens.snapshot();
      var doc = snap && snap.document;
      var ext = doc && typeof doc === 'object' && doc.$extensions && doc.$extensions['com.suse.lolly'];
      if (ext && Array.isArray(ext.tiers)) {
        var fromExt = parsePresenceRows(ext.tiers);
        if (fromExt) return fromExt;
      }
    } catch (_) {}
  }
  return null;
}

// Tiers in the order each first appears; a blank tier is a group of its own
// with no heading. Null when no logo carries a tier, so an untiered wall keeps
// the plain grid. Grouping ignores case and spacing; the first spelling seen is
// the heading. When a presence tier table is active, matched tiers appear first
// in the table's order with their presence share and minimum-size floor.
function tierGroups(items, tierTable) {
  if (!items.some(function (it) { return it.tier; })) return null;
  if (!tierTable || !tierTable.length) {
    var groups = [], byKey = {};
    items.forEach(function (it) {
      var key = it.tier.toLowerCase();
      if (!byKey[key]) { byKey[key] = { name: it.tier, items: [] }; groups.push(byKey[key]); }
      byKey[key].items.push(it);
    });
    return groups;
  }
  var byTableKey = {};
  for (var i = 0; i < tierTable.length; i++) {
    byTableKey[tierTable[i].id.toLowerCase()] = i;
    byTableKey[tierTable[i].label.toLowerCase()] = i;
  }
  var buckets = tierTable.map(function (row) {
    return { name: row.label, items: [], presence: row.presence, minSizePx: row.minSizePx };
  });
  var extra = [], extraByKey = {};
  items.forEach(function (it) {
    var key = it.tier.toLowerCase();
    var idx = byTableKey[key];
    if (idx !== undefined) {
      buckets[idx].items.push(it);
    } else {
      if (!extraByKey[key]) { extraByKey[key] = { name: it.tier, items: [] }; extra.push(extraByKey[key]); }
      extraByKey[key].items.push(it);
    }
  });
  return buckets.filter(function (b) { return b.items.length > 0; }).concat(extra);
}

// The tiered wall. Each tier is its own block of rows: a heading (when tier
// headings are on and the tier has a name), then its logos in rows, each row
// centred. With "step" sizing, tier k takes Columns + k logos per row, so every
// tier below the first draws smaller cells; "even" keeps Columns for all. Row
// heights scale with each tier's cell width so a cell keeps its shape from tier
// to tier, and the whole stack shares the height left after headings and gaps.
// The first tier's cells are never taller than they are wide, and the stack is
// centred, so a short wall does not push headings away from their logos.
function layoutTiers(groups, o, F) {
  var innerW = Math.max(0, F.W - 2 * o.padX), innerH = Math.max(0, F.H - 2 * o.padY);
  var tierGap = o.headings ? o.gapY : Math.max(16, 2 * o.gapY);
  var hasPresence = groups.some(function (g) { return g.presence > 0; });
  var leadPresence = 1;
  if (hasPresence) {
    for (var pi = 0; pi < groups.length; pi++) {
      if (groups[pi].presence > 0) { leadPresence = groups[pi].presence; break; }
    }
  }
  var baseCols = clamp(o.cols, 1, 12);
  var baseCw = Math.max(0, (innerW - (baseCols - 1) * o.gapX) / baseCols);
  var tiers = groups.map(function (g, k) {
    if (!hasPresence) {
      var cols = clamp(o.sizing === 'even' ? o.cols : o.cols + k, 1, 12);
      var cw = Math.max(0, (innerW - (cols - 1) * o.gapX) / cols);
      return { g: g, cols: cols, cw: cw, rows: Math.ceil(g.items.length / cols), heading: !!(o.headings && g.name), minSizePx: 0 };
    }
    var share = g.presence > 0 ? g.presence / leadPresence : 1;
    var linear = Math.sqrt(share);
    var minPx = g.minSizePx > 0 ? g.minSizePx : 0;
    var targetCw = Math.max(minPx, baseCw * linear);
    var maxFit = Math.max(1, Math.floor((innerW + o.gapX) / (Math.max(1, targetCw) + o.gapX)));
    var pCols = clamp(Math.min(Math.max(g.items.length, 1), maxFit), 1, 12);
    var pCw = Math.min(targetCw, Math.max(0, (innerW - (pCols - 1) * o.gapX) / pCols));
    if (minPx > 0 && pCw < minPx) {
      pCw = Math.min(innerW, minPx);
      pCols = clamp(Math.max(1, Math.floor((innerW + o.gapX) / (Math.max(1, pCw) + o.gapX))), 1, 12);
    }
    return { g: g, cols: pCols, cw: pCw, rows: Math.ceil(g.items.length / pCols), heading: !!(o.headings && g.name), minSizePx: minPx };
  });
  // Headings never take more than about a third of the height, so a wall with many
  // tiers keeps room for its logos: the type steps down from the usual size.
  var nHeads = tiers.filter(function (t) { return t.heading; }).length;
  var headSize = nHeads ? Math.max(11, Math.min(o.headingSize, Math.floor(innerH * 0.35 / (nHeads * 1.8)))) : o.headingSize;
  var headBand = Math.round(headSize * 1.8);
  var cw0 = tiers[0].cw || 1;
  var fixed = 0, weight = 0;
  tiers.forEach(function (t, k) {
    t.ratio = t.cw / cw0;
    fixed += (t.rows - 1) * o.gapY + (t.heading ? headBand : 0) + (k ? tierGap : 0);
    weight += t.rows * t.ratio;
  });
  var unit = weight > 0 ? Math.max(0, (innerH - fixed) / weight) : 0;
  unit = Math.min(unit, cw0);
  var used = fixed + unit * weight;
  if (hasPresence) {
    used = fixed;
    tiers.forEach(function (t) {
      t.ch = t.minSizePx > 0 ? Math.max(t.minSizePx, unit * t.ratio) : unit * t.ratio;
      used += t.rows * t.ch;
    });
  }
  var y = o.padY + Math.max(0, (innerH - used) / 2);
  var cells = [], headings = [];
  tiers.forEach(function (t, k) {
    if (k) y += tierGap;
    if (t.heading) {
      headings.push({ text: t.g.name, x: f2(F.W / 2), y: f2(y + headSize), size: headSize });
      y += headBand;
    }
    var ch = hasPresence ? t.ch : unit * t.ratio;
    for (var r = 0; r < t.rows; r++) {
      var row = t.g.items.slice(r * t.cols, (r + 1) * t.cols);
      var rowW = row.length * t.cw + (row.length - 1) * o.gapX;
      var x0 = o.padX + (innerW - rowW) / 2;
      row.forEach(function (it, c) {
        cells.push({ it: it, cell: { x: x0 + c * (t.cw + o.gapX), y: y, w: t.cw, h: ch } });
      });
      y += ch + (r < t.rows - 1 ? o.gapY : 0);
    }
  });
  return { cells: cells, headings: headings, used: used };
}

// The whole wall in frame F: { placed, headings }. `s` is what compute() decided
// (the visible logos, the options, the repeat mode and rows, the tier groups).
//
// In a frame of another shape the counts adapt so each cell keeps the shape it has
// on the canvas: with n logos in c columns the cell's width over its height goes
// as (W / H) * n / c^2, so a frame r times the canvas's width-over-height keeps
// the cell shape with c * sqrt(r) columns (and a backdrop's rows divide by the
// same factor). A tall 1080 x 1920 frame turns 4 columns into 2; a 3:1 banner
// turns them into 5. Tiers step down from the adapted count as they do from
// Columns, which is rounded the way that fills more of the frame: a tier's cells
// are never taller than wide, so a count that rounds up can leave the stack short
// of the frame's height. The manifest's own frame takes the counts as set.
var WALL_STYLES = { classic: 1, gallery: 1, sanctuary: 1, editorial: 1, monolith: 1, minimal: 1 };
var STYLE_INSET = { classic: 0, gallery: 0.14, sanctuary: 0.18, editorial: 0.08, monolith: 0.08, minimal: 0.12 };

function styleCellBox(it, cell, style) {
  var box = logoBox(it, cell);
  var inset = STYLE_INSET[style] || 0;
  if (!inset) return box;
  var topPad = style === 'editorial' ? clamp(Math.round(cell.h * 0.18), 20, 32) : 0;
  var maxW = Math.max(0, cell.w * (1 - inset * 2));
  var maxH = Math.max(0, (cell.h - topPad) * (1 - inset * 2));
  var scale = Math.min(1, box.w > 0 ? maxW / box.w : 1, box.h > 0 ? maxH / box.h : 1);
  var w = box.w * scale;
  var h = box.h * scale;
  return {
    x: cell.x + (cell.w - w) / 2,
    y: cell.y + topPad + (cell.h - topPad - h) / 2,
    w: w,
    h: h,
  };
}

function buildStyleMeta(style, inputs, palette) {
  if (!style || style === 'classic') return null;
  var basePaper = surfaceHex(palette.surfacePaper, '#f6f7f9');
  var baseInk = surfaceHex(palette.surfaceInk, '#17232b');
  var baseAccent = surfaceHex(palette.surfaceAccent, baseInk);
  var ground = inputs.ground || 'tint';
  var meta = {
    style: style,
    paper: basePaper,
    ink: baseInk,
    accent: baseAccent,
    rule: surfaceMix(basePaper, baseInk, 0.2),
    hairline: surfaceMix(basePaper, baseInk, 0.12),
    mat: surfaceMix(basePaper, baseInk, 0.035),
    indexInk: surfaceReadable(surfaceMix(baseInk, basePaper, 0.3), basePaper, [baseInk, '#111111', '#ffffff']),
    bandBg: '',
  };
  if (style === 'monolith') {
    var bandBg = (ground === 'ink' || ground === 'lead')
      ? basePaper
      : (colorLuminance(basePaper) >= 0.35 ? baseInk : basePaper);
    var bandInk = surfaceReadable(basePaper, bandBg, [baseInk, '#ffffff', '#111111']);
    meta.bandBg = bandBg;
    meta.ink = bandInk;
    meta.accent = surfaceContrast(baseAccent, bandBg) >= 3 ? baseAccent : bandInk;
    meta.rule = surfaceMix(bandBg, bandInk, 0.22);
    meta.hairline = surfaceMix(bandBg, bandInk, 0.14);
    meta.indexInk = bandInk;
  }
  return meta;
}

function styleLayers(s, placed, headings, F) {
  var meta = s.styleMeta;
  if (!meta) return { plates: '', decoration: '' };
  var style = meta.style;
  var plates = '';
  var deco = '';
  var padX = s.o.padX, padY = s.o.padY;
  var innerX = f2(Math.max(16, padX * 0.55));
  var innerY = f2(Math.max(16, padY * 0.55));
  var innerW = f2(Math.max(0, F.W - innerX * 2));
  var innerH = f2(Math.max(0, F.H - innerY * 2));

  if (style === 'monolith') {
    plates += '<rect class="lw-monolith-band" x="0" y="0" width="' + F.W + '" height="' + F.H + '" fill="' + esc(meta.bandBg) + '"/>';
    plates += '<rect class="lw-monolith-accent" x="0" y="0" width="' + F.W + '" height="6" fill="' + esc(meta.accent) + '"/>';
    plates += '<rect class="lw-monolith-frame" x="' + innerX + '" y="' + innerY + '" width="' + innerW + '" height="' + innerH + '" fill="none" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
  } else if (style === 'gallery') {
    plates += '<rect class="lw-gallery-frame" x="' + innerX + '" y="' + innerY + '" width="' + innerW + '" height="' + innerH + '" fill="none" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
    if (!s.doRepeat && s.arrangement === 'wall') {
      placed.forEach(function (p) {
        var c = p.cell;
        var x = f2(c.x), y = f2(c.y), w = f2(Math.max(0, c.w)), h = f2(Math.max(0, c.h));
        plates += '<rect class="lw-cell-mat" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + esc(meta.mat) + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
        if (w > 18 && h > 18) {
          plates += '<rect class="lw-cell-mat-inner" x="' + f2(c.x + 6) + '" y="' + f2(c.y + 6) + '" width="' + f2(w - 12) + '" height="' + f2(h - 12) + '" fill="none" stroke="' + esc(meta.hairline) + '" stroke-width="0.75"/>';
        }
      });
    }
  } else if (style === 'sanctuary') {
    var sY1 = f2(Math.max(12, padY * 0.55));
    var sY2 = f2(Math.max(12, F.H - padY * 0.55));
    plates += '<line class="lw-sanctuary-rule" x1="' + f2(padX) + '" y1="' + sY1 + '" x2="' + f2(F.W - padX) + '" y2="' + sY1 + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
    plates += '<line class="lw-sanctuary-rule" x1="' + f2(padX) + '" y1="' + sY2 + '" x2="' + f2(F.W - padX) + '" y2="' + sY2 + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
    if (headings.length > 1) {
      for (var hi = 1; hi < headings.length; hi++) {
        var hy = f2(headings[hi].y - headings[hi].size * 1.45);
        plates += '<line class="lw-sanctuary-divider" x1="' + f2(padX + (F.W - 2 * padX) * 0.2) + '" y1="' + hy + '" x2="' + f2(F.W - padX - (F.W - 2 * padX) * 0.2) + '" y2="' + hy + '" stroke="' + esc(meta.hairline) + '" stroke-width="1"/>';
      }
    }
  } else if (style === 'editorial') {
    if (!s.doRepeat && s.arrangement === 'wall' && placed.length) {
      var rows = [];
      placed.forEach(function (p) {
        var ry = Math.round(p.cell.y);
        var found = rows.find(function (r) { return Math.abs(r.y - ry) < 2; });
        if (!found) { found = { y: p.cell.y, h: p.cell.h, items: [] }; rows.push(found); }
        found.items.push(p);
      });
      var xStart = f2(padX), xEnd = f2(F.W - padX);
      rows.forEach(function (row, ri) {
        var topY = f2(row.y);
        var botY = f2(row.y + row.h);
        plates += '<line class="lw-editorial-rule" x1="' + xStart + '" y1="' + topY + '" x2="' + xEnd + '" y2="' + topY + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
        if (ri === rows.length - 1) {
          plates += '<line class="lw-editorial-rule" x1="' + xStart + '" y1="' + botY + '" x2="' + xEnd + '" y2="' + botY + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
        }
        row.items.sort(function (a, b) { return a.cell.x - b.cell.x; });
        for (var ci = 1; ci < row.items.length; ci++) {
          var prev = row.items[ci - 1].cell;
          var curr = row.items[ci].cell;
          var midX = f2((prev.x + prev.w + curr.x) / 2);
          plates += '<line class="lw-editorial-vrule" x1="' + midX + '" y1="' + f2(row.y + 6) + '" x2="' + midX + '" y2="' + f2(row.y + row.h - 6) + '" stroke="' + esc(meta.hairline) + '" stroke-width="1"/>';
        }
      });
      placed.forEach(function (p, idx) {
        var label = idx + 1 < 10 ? '0' + (idx + 1) : String(idx + 1);
        var c = p.cell;
        var fs = f2(clamp(Math.min(c.w, c.h) * 0.085, 10, 14));
        deco += '<text class="lw-index" x="' + f2(c.x + 8) + '" y="' + f2(c.y + fs + 7) + '" font-size="' + fs + '" font-weight="600" letter-spacing="0.08em" fill="' + esc(meta.indexInk) + '">' + label + '</text>';
      });
    } else if (headings.length) {
      headings.forEach(function (h) {
        var uy = f2(h.y + 8);
        plates += '<line class="lw-editorial-rule" x1="' + f2(padX) + '" y1="' + uy + '" x2="' + f2(F.W - padX) + '" y2="' + uy + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
      });
    }
  } else if (style === 'minimal') {
    var rw = f2(Math.min(120, Math.max(48, F.W * 0.1)));
    var rx1 = f2((F.W - rw) / 2);
    var rx2 = f2((F.W + rw) / 2);
    var my1 = f2(Math.max(14, padY * 0.55));
    var my2 = f2(Math.max(14, F.H - padY * 0.55));
    plates += '<line class="lw-minimal-rule" x1="' + rx1 + '" y1="' + my1 + '" x2="' + rx2 + '" y2="' + my1 + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
    plates += '<line class="lw-minimal-rule" x1="' + rx1 + '" y1="' + my2 + '" x2="' + rx2 + '" y2="' + my2 + '" stroke="' + esc(meta.rule) + '" stroke-width="1"/>';
  }

  return { plates: plates, decoration: deco };
}

function decorateHeadings(headings, meta) {
  if (!meta) return headings;
  var opts = {
    fill: meta.style === 'monolith' ? meta.ink : undefined,
    weight: (meta.style === 'sanctuary' || meta.style === 'minimal') ? 500 : 600,
    tracking: meta.style === 'sanctuary' ? '0.14em'
      : meta.style === 'minimal' ? '0.12em'
      : meta.style === 'editorial' ? '0.08em'
      : meta.style === 'monolith' ? '0.06em'
      : undefined,
  };
  return headings.map(function (h) {
    var out = Object.assign({}, h);
    if (opts.fill) out.fill = opts.fill;
    if (opts.weight !== 600) out.weight = opts.weight;
    if (opts.tracking) out.tracking = opts.tracking;
    return out;
  });
}

function wallLayout(s, F) {
  if (s.arrangement !== 'wall') {
    var lockup = lockupLayout(s, F);
    if (s.styleMeta) {
      var lStyle = styleLayers(s, lockup.placed, [], F);
      if (lStyle.plates) {
        var existingPlates = (lockup.plates || '').replace(/^<g class="lw-plates">|<\/g>$/g, '');
        lockup.plates = '<g class="lw-plates">' + lStyle.plates + existingPlates + '</g>';
      }
      if (lStyle.decoration) {
        var existingDeco = (lockup.decoration || '').replace(/^<g class="lw-lockup">|<\/g>$/g, '');
        lockup.decoration = '<g class="lw-lockup">' + existingDeco + lStyle.decoration + '</g>';
      }
    }
    return lockup;
  }
  var o = s.o, rowsN = s.rowsN, ideal = o.cols;
  if (F.W !== WALL_W || F.H !== WALL_H) {
    var k = Math.sqrt((F.W / F.H) / (WALL_W / WALL_H));
    ideal = o.cols * k;
    o = Object.assign({}, o, { cols: clamp(Math.round(ideal), 1, 12) });
    rowsN = clamp(Math.round(rowsN / k), 2, 32);
  }
  if (!s.visible.length) {
    if (!s.styleMeta) return { placed: [], headings: [] };
    var eStyle = styleLayers(s, [], [], F);
    return {
      placed: [], headings: [],
      plates: eStyle.plates ? '<g class="lw-plates">' + eStyle.plates + '</g>' : '',
      decoration: eStyle.decoration ? '<g class="lw-lockup">' + eStyle.decoration + '</g>' : '',
    };
  }
  var placed, heads = [];
  if (s.doRepeat) {
    placed = layoutRepeat(s.visible, o, s.mode, rowsN, F);
  } else if (s.groups) {
    var t = layoutTiers(s.groups, o, F);
    var other = clamp(o.cols > ideal ? Math.floor(ideal) : Math.ceil(ideal), 1, 12);
    if (other !== o.cols) {
      var t2 = layoutTiers(s.groups, Object.assign({}, o, { cols: other }), F);
      if (t2.used > t.used + 0.5) t = t2;
    }
    placed = t.cells;
    heads = t.headings;
  } else {
    placed = layoutGrid(s.visible, o, F);
  }
  if (!s.styleMeta) return { placed: placed, headings: heads };
  var layers = styleLayers(s, placed, heads, F);
  return {
    placed: placed,
    headings: decorateHeadings(heads, s.styleMeta),
    plates: layers.plates ? '<g class="lw-plates">' + layers.plates + '</g>' : '',
    decoration: layers.decoration ? '<g class="lw-lockup">' + layers.decoration + '</g>' : '',
  };
}

// The backdrop's clip, at the padding edge of frame F.
function clipRect(o, F) {
  return { x: f2(o.padX), y: f2(o.padY), w: f2(Math.max(0, F.W - 2 * o.padX)), h: f2(Math.max(0, F.H - 2 * o.padY)) };
}

// Read the same bounds the image or inline vector will draw, after trimming.
async function markProportion(it) {
  if (it.vec) return it.vec.vb.w / it.vec.vb.h;
  if (it.isSvg) {
    var box = svgRootBox(await getSvgText(it.displayUrl || it.url));
    if (box) return box.w / box.h;
  }
  var img = await getImage(it.displayUrl || it.url);
  return (img.naturalWidth || img.width) / (img.naturalHeight || img.height);
}

// The solver owns placement. Search the common height to express a pixel gap,
// a one-pixel rule floor and the caption band in its proportional units.
function solveMarks(s, F, direction) {
  var pair = s.arrangement === 'pair';
  var members = s.visible.map(function (it) {
    // A pair keeps half a mark's height clear. A strip's rule keeps a quarter on each side;
    // with no rule, the Gap input alone spaces a strip, as in the wall.
    var m = { id: String(it.index), proportion: it.proportion, relativeHeight: pair ? it.pmul : 1, clearSpace: pair ? 0.5 : (s.divider ? 0.25 : 0) };
    if (pair && it.plateColor) m.plate = { pad: 0.28, radius: 0.14 };
    return m;
  });
  var tallest = Math.max.apply(null, members.map(function (m) { return m.relativeHeight; }));
  var widest = Math.max.apply(null, members.map(function (m) {
    var pad = m.plate ? m.plate.pad * m.relativeHeight : 0;
    return m.proportion * m.relativeHeight + 2 * pad;
  }));
  var innerW = Math.max(0, F.W - 2 * s.o.padX), innerH = Math.max(0, F.H - 2 * s.o.padY);
  function solve(height, minimum) {
    var tall = height * tallest;
    // The caption line keeps one em above its baseline and 0.2 em below.
    var band = s.caption ? tall * 0.5 + Math.max(12, tall * 0.22) * 1.2 : 0;
    var arrangement = { kind: pair ? 'co-brand' : 'strip', direction: direction, gap: pair ? 0 : s.o.gapX / height };
    if (!pair) arrangement.gapY = s.o.gapY / height;
    if (s.divider) {
      if (pair && s.joiner === 'cross') {
        arrangement.divider = {
          kind: 'cross',
          thickness: Math.max(tallest / 28, 1.5 / height),
          length: tallest * 0.34,
        };
      } else {
        arrangement.divider = {
          thickness: Math.max(tallest / 160, 1 / height),
          length: direction === 'stack' ? widest * 0.4 : tallest,
        };
      }
    }
    if (!pair && arrangement.divider) arrangement.gap = Math.max(0, (s.o.gapX / height - arrangement.divider.thickness) / 2);
    return LollyLockup.solveLockup(members.map(function (m) {
      return Object.assign({}, m, { minSize: { px: minimum } });
    }), arrangement, { x: s.o.padX, y: s.o.padY, width: innerW, height: Math.max(0, innerH - band) }, { pixelsPerUnit: 1 });
  }
  var low = 0, high = innerH / tallest;
  for (var step = 0; step < 40; step++) {
    var mid = (low + high) / 2;
    var trial = solve(Math.max(mid, 1e-9), 0);
    if (trial.scale >= mid) low = mid; else high = mid;
  }
  var result = solve(Math.max(low, 1e-9), 8);
  return { result: result, height: low };
}

function lockupLayout(s, F) {
  if (!s.visible.length) return { placed: [], headings: [], decoration: '', plates: '' };
  var solved = solveMarks(s, F, 'row');
  if (s.arrangement === 'pair') {
    var stack = solveMarks(s, F, 'stack');
    if (stack.height > solved.height) solved = stack;
  }
  var result = solved.result;
  if (!result.ok) {
    var failure = result.failures[0];
    var it = s.visible[failure.index];
    return { placed: [], headings: [], decoration: '', plates: '', failure: it.name + "'s mark would be drawn " + f2(failure.drawnHeight)
      + ' px tall. That is too small to read. Use a larger size or fewer logos.' };
  }
  var decoration = result.dividers.map(function (rule) {
    if (rule.kind === 'cross') {
      var sw = f2(Math.max(1, rule.strokeWidth || 2));
      var x1 = f2(rule.x), y1 = f2(rule.y), x2 = f2(rule.x + rule.width), y2 = f2(rule.y + rule.height);
      return '<g class="lw-cross" stroke="' + esc(s.ink) + '" stroke-width="' + sw + '" stroke-linecap="round">'
        + '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>'
        + '<line x1="' + x2 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y2 + '"/>'
        + '</g>';
    }
    return '<rect class="lw-rule" x="' + f2(rule.x) + '" y="' + f2(rule.y) + '" width="' + f2(rule.width)
      + '" height="' + f2(rule.height) + '" fill="' + esc(s.ink) + '"/>';
  }).join('');
  var plates = '';
  if (result.plates && result.plates.length) {
    plates = '<g class="lw-plates">' + result.plates.map(function (plate) {
      var item = s.visible[plate.index];
      var fill = item && item.plateColor ? item.plateColor : '#ffffff';
      return '<rect class="lw-plate" x="' + f2(plate.x) + '" y="' + f2(plate.y)
        + '" width="' + f2(plate.width) + '" height="' + f2(plate.height)
        + '" rx="' + f2(plate.radius) + '" ry="' + f2(plate.radius)
        + '" fill="' + esc(fill) + '"/>';
    }).join('') + '</g>';
  }
  if (s.caption) {
    var tall = Math.max.apply(null, result.marks.map(function (m) { return m.height; }));
    var bottom = Math.max.apply(null, result.marks.map(function (m) { return m.y + m.height; })
      .concat((result.plates || []).map(function (p) { return p.y + p.height; })));
    var size = Math.max(12, tall * 0.22);
    decoration += '<text class="lw-caption" x="' + f2(F.W / 2) + '" y="' + f2(bottom + tall * 0.5 + size)
      + '" text-anchor="middle" font-family="' + esc(s.font) + '" font-size="' + f2(size) + '" style="line-height:1.2" fill="' + esc(s.ink) + '">'
      + esc(s.caption) + '</text>';
  }
  return {
    placed: result.marks.map(function (m) {
      return { it: s.visible[m.index], box: { x: m.x, y: m.y, w: m.width, h: m.height } };
    }), headings: [], decoration: '<g class="lw-lockup">' + decoration + '</g>', plates: plates,
  };
}

// One placed logo for the template. An image: href + box, the template fits it
// with "meet". A vector: the nested one-ink <svg>, built here because its box
// differs per copy on a repeated wall.
function placeCell(p, style) {
  var it = p.it, box = p.box || (style && style !== 'classic' ? styleCellBox(it, p.cell, style) : logoBox(it, p.cell));
  var cell = {
    index: it.index,
    name: it.name,
    x: f2(box.x), y: f2(box.y), w: f2(Math.max(0, box.w)), h: f2(Math.max(0, box.h)),
    opacity: f2(it.opacity),
    dim: it.opacity < 1,
    grey: it.filter === 'grayscale' && !it.vec,
  };
  if (it.vec) {
    var vb = it.vec.vb;
    cell.cellSvg = '<svg x="' + cell.x + '" y="' + cell.y + '" width="' + cell.w + '" height="' + cell.h + '" '
      + 'viewBox="' + f2(vb.x) + ' ' + f2(vb.y) + ' ' + f2(vb.w) + ' ' + f2(vb.h) + '" '
      + 'preserveAspectRatio="xMidYMid meet">' + it.vec.inner + '</svg>';
  } else {
    cell.href = it.href;
  }
  return cell;
}

// ── lifecycle ────────────────────────────────────────────────────────────────

// True when somebody chose a background that the colour treatment does not draw.
function unusedBackground(model, ground) {
  if (ground !== 'lead' && ground !== 'ink') return false;
  var input = model.find(function (i) { return i.id === 'background'; });
  return Boolean(input && input.isDirty && String(input.value) !== String(input.default));
}

// True when a ground was asked for while Transparent background still holds its
// default. A value somebody set (a flag, a link, the sidebar) is marked dirty.
function chosenGround(model) {
  var byId = {};
  model.forEach(function (i) { byId[i.id] = i; });
  var clear = byId.transparentBg;
  if (!clear || clear.isDirty || !flag(clear.value)) return false;
  return ['ground', 'background'].some(function (id) { return byId[id] && byId[id].isDirty; });
}

async function compute(model, canvasSize) {
  var inputs = inputsFrom(model);
  var arrangement = inputs.arrangement === 'pair' || inputs.arrangement === 'strip' ? inputs.arrangement : 'wall';
  // The wall has no ground until someone asks for one. Choosing a colour treatment
  // or a background is asking, so that choice turns Transparent background off,
  // unless the person set Transparent background themselves. The switch is written
  // back as a value so the sidebar, the link and the export all agree.
  var paintChosen = chosenGround(model);
  if (paintChosen) inputs.transparentBg = false;
  _transparent = flag(inputs.transparentBg);
  var palette = await toolSurface(inputs, { ink: 'headingColor', accent: 'inkColor' }, model);
  var rawStyle = typeof inputs.style === 'string' ? inputs.style : 'classic';
  var style = WALL_STYLES[rawStyle] ? rawStyle : 'classic';
  var styleMeta = buildStyleMeta(style, inputs, palette);
  _monolithBg = styleMeta && styleMeta.bandBg ? styleMeta.bandBg : '';
  inputs = Object.assign({}, inputs, { background: palette.surfacePaper, headingColor: palette.surfaceInk, inkColor: palette.surfaceAccent });
  _bg = palette.surfacePaper;
  // Lead colour and Ink take the ground from the design system. A background
  // somebody chose is then not drawn, and the wall says so under that input.
  if (unusedBackground(model, inputs.ground) && !palette.inputNotices.background) {
    palette.inputNotices.background = { tone: 'info', text: 'This colour is not drawn: the Lead colour and Ink treatments take the ground from the design system. Choose Surface to draw this colour.' };
  }
  var balance = arrangement === 'wall' && inputs.balance !== false; // optical weight applies to the wall
  var trim = inputs.trim !== false;               // content-box margin trim, default on
  var vectorizeAll = inputs.vectorizeAll === true; // wall-wide "Render all as vector"

  // One render list for every layout: each logo an image or a one-ink vector
  // ("Render as vector", wall-wide or per logo).
  var items = await buildItems(inputs, balance, trim, vectorizeAll);

  // Build the vector for each vectorised logo. Tracing an image needs a canvas;
  // recolouring an SVG does not. Whatever cannot be built keeps its image.
  var ink = styleMeta && styleMeta.style === 'monolith' ? styleMeta.ink : color(inputs.inkColor, '#0c322c');
  var globalTP = traceParams(inputs.threshold, inputs.invert, inputs.detail, inputs.smoothing);
  var untraced = 0;
  await Promise.all(items.map(async function (it) {
    if (!it.vectorize || !it.url) return;
    try { it.vec = await buildVectorLogo(it, ink, globalTP); }
    catch (e) { if (host.log) host.log('warn', 'logo-wall: vectorise failed', { error: String(e) }); }
    if (!it.vec && !it.isSvg && !canPixels()) untraced++;
  }));
  if (untraced) {
    warnOnce('vectorize', 'Render as vector needs pixel access to trace an image logo, which this shell does not have, so '
      + untraced + (untraced === 1 ? ' image logo stays a picture.' : ' image logos stay pictures.') + ' SVG logos are still recoloured.');
  }

  // Each drawn logo carries its own bytes, so the exported .svg stands alone.
  await Promise.all(items.map(async function (it) {
    if (it.url && !it.vec) it.href = await embedHref(it.displayUrl || it.url, it.isSvg);
  }));

  pruneCaches(items.map(function (it) { return it.url; }));
  // Only blocks with an image occupy a cell (each keeps its original index for
  // canvas click-to-focus), so an imageless block never leaves a gap.
  var visible = items.filter(function (it) { return it.url; });
  if (arrangement === 'pair' && visible.length > 2) {
    palette.inputNotices.arrangement = { tone: 'info', text: 'A pair draws the first two logos.' };
    visible = visible.slice(0, 2);
  }
  if (arrangement !== 'wall') {
    await Promise.all(visible.map(async function (it) { it.proportion = await markProportion(it); }));
  }
  var joinerInput = model.find(function (i) { return i.id === 'joiner'; });
  var dividerInput = model.find(function (i) { return i.id === 'divider'; });
  var pairJoiner = 'rule';
  if (arrangement === 'pair') {
    var rawJoiner = joinerInput && joinerInput.isDirty
      ? inputs.joiner
      : (dividerInput && dividerInput.isDirty ? inputs.divider : inputs.joiner);
    pairJoiner = rawJoiner === 'cross' || rawJoiner === 'none' ? rawJoiner : 'rule';
    var plateMode = inputs.plate === 'off' || inputs.plate === 'light' || inputs.plate === 'dark' ? inputs.plate : 'auto';
    if (plateMode !== 'off' && visible.length) {
      var relGrounds = await relationGroundsMap();
      var bgColour = _transparent ? null : (/^\s*(transparent|none)?\s*$/i.test(String(inputs.background || '')) ? null : (palette.surfaceGround || _bg));
      var groundInfo = { surface: bgColour && colorLuminance(bgColour) < 0.35 ? 'dark' : 'light', colour: bgColour };
      var hasDeclared = false;
      for (var vi = 0; vi < visible.length; vi++) {
        var item = visible[vi];
        var allowed = item.grounds.length ? item.grounds : (item.assetId && relGrounds[item.assetId]) || null;
        if (allowed && allowed.length) {
          hasDeclared = true;
          var needed = bgColour ? LollyLockup.pickPlateGround(groundInfo, allowed) : null;
          if (plateMode === 'auto') item.plateColor = needed;
          else if (needed) item.plateColor = plateMode === 'dark' ? '#000000' : '#ffffff';
        }
      }
      if (!hasDeclared && (plateMode === 'light' || plateMode === 'dark')) {
        var target = visible.length > 1 ? visible[1] : visible[0];
        target.plateColor = plateMode === 'dark' ? '#000000' : '#ffffff';
      }
    }
  }

  var o = {
    cols: clamp(Math.round(num(inputs.columns, 4)), 1, 10),
    gapX: clamp(num(inputs.gap, 32), 0, 400),
    gapY: clamp(num(inputs.gapY, 32), 0, 400),
    padX: clamp(num(inputs.padding, 48), 0, 600),
    padY: clamp(num(inputs.paddingY, 48), 0, 600),
    headings: inputs.tierHeadings !== false,
    sizing: inputs.tierSizing === 'even' ? 'even' : 'step',
    headingSize: 22,
  };
  // Step & repeat ignores tiers: a backdrop cycles the whole set in its own order.
  var mode = typeof inputs.repeat === 'string' ? inputs.repeat : 'off';
  var doRepeat = arrangement === 'wall' && (mode === 'grid' || mode === 'brick' || mode === 'checker') && visible.length > 0;
  var presenceTable = arrangement === 'wall' && !doRepeat && visible.some(function (it) { return it.tier; })
    ? await activePresenceTiers()
    : null;
  var state = {
    arrangement: arrangement,
    style: style,
    styleMeta: styleMeta,
    divider: arrangement === 'pair' ? pairJoiner !== 'none' : inputs.divider !== 'none',
    joiner: pairJoiner,
    caption: tierName(inputs.caption),
    ink: styleMeta && styleMeta.style === 'monolith' ? styleMeta.ink : palette.surfaceInk,
    font: arrangement !== 'wall' && inputs.caption ? await headingFont(['brand']) : '',
    visible: visible, o: o, mode: mode, doRepeat: doRepeat,
    rowsN: clamp(Math.round(num(inputs.repeatRows, 6)), 2, 16),
    groups: doRepeat ? null : tierGroups(visible, presenceTable),
  };
  // The canvas's frame: the manifest's, or one of the canvas's shape.
  var F = arrangement === 'wall' ? canvasFrame(canvasSize) : lockupFrame(canvasSize);
  var lay = wallLayout(state, F);
  if (lay.failure) {
    palette.inputNotices.arrangement = { tone: 'warning', text: 'A logo would be too small to read at this size. Use a larger size or fewer logos.' };
  }
  var headings = lay.headings;

  var cells = lay.placed.map(function (p) { return placeCell(p, style); });
  // What an export at another shape lays out again (restage): the decisions, the
  // frame they filled, and which logo each drawn cell is, in drawing order.
  _last = { state: state, frame: F, cellIndex: cells.map(function (c) { return c.index; }), headings: headings.length };
  var defs = '';
  if (cells.some(function (c) { return c.grey; }) || (arrangement !== 'wall' && visible.some(function (it) { return it.filter === 'grayscale' && !it.vec; }))) {
    // CSS grayscale(1) as an SVG filter: the same luminance weights, in sRGB.
    defs += '<filter id="lw-grey" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/></filter>';
  }
  if (doRepeat) {
    var clip = clipRect(o, F);
    defs += '<clipPath id="lw-clip"><rect x="' + clip.x + '" y="' + clip.y + '" width="'
      + clip.w + '" height="' + clip.h + '"/></clipPath>';
  }
  // Every extra is set on every run: extras persist between runs, so one left
  // unset would strand a stale value after the input that produced it changes.
  return {
    wallW: F.W,
    wallH: F.H,
    inputNotices: palette.inputNotices,
    transparentBg: paintChosen ? false : undefined,
    surfaceGround: palette.surfaceGround, surfaceInk: palette.surfaceInk,
    wallBg: _transparent ? '' : (/^\s*(transparent|none)?\s*$/i.test(String(inputs.background || '')) ? '' : _bg),
    wallCells: cells,
    wallHasLogos: visible.length > 0,
    wallPlates: lay.plates || '',
    wallDecoration: lay.decoration || '',
    wallHeadings: headings,
    wallFont: headings.length ? await headingFont() : '',
    wallDefs: defs ? '<defs>' + defs + '</defs>' : '',
    wallClip: doRepeat,
  };
}

// The tier headings' face: the design system's heading face (font.display), then
// its text face (font.brand), then SUSE, the face the shell sets everything in when
// a design system has no type tokens. It is the same order as the shell's
// --font-display and --font-brand, which styles.css sets the headings in on the
// canvas. A headless SVG has no stylesheet, so the CLI, the TUI and the MCP server
// read this attribute to outline the headings, and a viewer reads it when the text
// stays live. The generic family is only the last entry, never the whole list.
var FAMILY_NAME = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/;   // the shell's brand-vars.ts rule
var GENERIC_FAMILY = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-(sans-serif|serif|monospace|rounded)|emoji|math|fangsong)$/i;
async function headingFont(roles) {
  var faces = [];
  function add(name) {
    var n = String(name).trim().replace(/^['"]+|['"]+$/g, '').trim();
    if (!FAMILY_NAME.test(n) || GENERIC_FAMILY.test(n)) return;
    if (faces.some(function (f) { return f.toLowerCase() === n.toLowerCase(); })) return;
    faces.push(n);
  }
  if (host.tokens && host.tokens.resolve) {
    for (var role of roles || ['display', 'brand']) {
      try {
        var v = await host.tokens.resolve('{font.' + role + '}');
        var list = Array.isArray(v) ? v : (typeof v === 'string' && v.charAt(0) !== '{' ? v.split(',') : []);
        list.forEach(add);
      } catch (e) { /* this role is unset: the next one, or SUSE, sets the headings */ }
    }
  }
  add('SUSE');
  // A name with a space or a digit is quoted, so "Source Sans 3" stays one family.
  return faces.map(function (f) { return /^[A-Za-z_-][A-Za-z0-9_-]*$/.test(f) ? f : "'" + f + "'"; }).join(', ') + ', sans-serif';
}

// ctx.canvasSize is absent on an engine older than 1.293: the wall then fills the
// manifest's canvas, as it always did. A change of size arrives as onInput with id
// '__canvasSize' and lays the same logos out again.
function onInit(ctx) { return compute(ctx.model, ctx.canvasSize); }
function onInput(ctx) { return compute(ctx.model, ctx.canvasSize); }

// ── export at another shape ──────────────────────────────────────────────────

// A width or height as CSS px, read the way the engine's parseDimension reads it:
// a number or "1080" is px, "210mm" carries its own unit. Null when it is not a
// positive length.
var UNIT_PX = { px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, pt: 96 / 72 };
function cssPx(v) {
  var m = /^\s*((?:\d+(?:\.\d+)?|\.\d+))\s*(px|in|cm|mm|pt)?\s*$/i.exec(String(v == null ? '' : v));
  if (!m) return null;
  var n = parseFloat(m[1]) * UNIT_PX[(m[2] || 'px').toLowerCase()];
  return n > 0 ? n : null;
}

// The frame for a canvas or an export of w x h CSS px. The frame keeps the
// manifest canvas's AREA and takes that shape, so a frame of the manifest's own
// shape is the canvas exactly and padding, gaps and headings keep their size
// against the whole picture: 1080 x 1920 lays out in 720 x 1280, an A4 page in
// about 807 x 1142.
function frameFor(w, h) {
  if (!(w > 0) || !(h > 0)) return CANVAS_FRAME;
  var a = w / h;
  if (Math.abs(a / (WALL_W / WALL_H) - 1) < 0.001) return CANVAS_FRAME;
  var W = Math.sqrt(WALL_W * WALL_H * a);
  return { W: f2(W), H: f2(W / a) };
}

// The frame for the canvas size the engine hands every hook (CSS px).
function canvasFrame(size) {
  return size ? frameFor(Number(size.width), Number(size.height)) : CANVAS_FRAME;
}

function lockupFrame(size) {
  return size && size.width > 0 && size.height > 0 ? { W: Number(size.width), H: Number(size.height) } : CANVAS_FRAME;
}

function lockupExportFrame(opts, current) {
  if (!opts || opts.thumbnail) return current;
  var w = cssPx(opts.width), h = cssPx(opts.height);
  return { W: w || (h ? h * current.W / current.H : current.W), H: h || (w ? w * current.H / current.W : current.H) };
}

// The frame an export lays out in, or null when it is the frame the canvas was
// drawn in (`current`). A size that gives only one side keeps the canvas's shape.
function exportFrame(opts, current) {
  if (!opts || opts.thumbnail) return null;
  var w = cssPx(opts.width), h = cssPx(opts.height);
  if (!w || !h) return null;
  if (Math.abs((w / h) / (current.W / current.H) - 1) < 0.001) return null;
  return frameFor(w, h);
}

function childElements(el, tag) {
  var out = [];
  for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
    if (!tag || c.tagName.toLowerCase() === tag) out.push(c);
  }
  return out;
}

// Lay the drawn wall out again in the export's frame, in the node the shell is
// about to export. Each placed logo is a copy of the element the canvas drew for
// that logo, moved to its new box, so every attribute the canvas carries (paint
// bindings, filters, the vector ink) travels unchanged. Anything that does not
// match the last layout (a wall drawn by another render) is left as it is.
function restage(ctx) {
  var isLockup = _last && _last.state.arrangement !== 'wall';
  var hasLayers = _last && (isLockup || (_last.state.style && _last.state.style !== 'classic'));
  var F = _last ? (isLockup ? lockupExportFrame(ctx.opts, _last.frame) : exportFrame(ctx.opts, _last.frame)) : null;
  var lay = F && _last ? wallLayout(_last.state, F) : null;
  if (lay && lay.failure) throw new Error(lay.failure);
  if (isLockup && F.W === _last.frame.W && F.H === _last.frame.H) return;
  var node = ctx.node;
  if (!F || !_last || !node || !node.querySelector) return;
  var svg = node.matches && node.matches('svg.lw-svg') ? node : node.querySelector('svg.lw-svg');
  var group = svg && childElements(svg, 'g').find(function (g) {
    var cls = g.getAttribute('class') || '';
    return cls.indexOf('lw-plates') === -1 && cls.indexOf('lw-lockup') === -1;
  });
  if (!group) return;
  var drawn = childElements(group);
  var heads = childElements(svg, 'text');
  if (drawn.length !== _last.cellIndex.length || heads.length !== _last.headings) return;
  var first = {};
  _last.cellIndex.forEach(function (index, i) { if (!(index in first)) first[index] = drawn[i]; });

  var staged = { svg: svg, group: group, nodes: Array.prototype.slice.call(group.childNodes), attrs: [], node: null };
  function set(el, name, value) {
    staged.attrs.push([el, name, el.getAttribute(name)]);
    el.setAttribute(name, String(value));
  }
  set(svg, 'viewBox', '0 0 ' + F.W + ' ' + F.H);
  set(svg, 'width', F.W);
  set(svg, 'height', F.H);
  var bg = childElements(svg, 'rect')[0];
  if (bg) { set(bg, 'width', F.W); set(bg, 'height', F.H); }
  var clipEl = svg.querySelector('#lw-clip rect');
  if (clipEl) {
    var clip = clipRect(_last.state.o, F);
    set(clipEl, 'x', clip.x); set(clipEl, 'y', clip.y); set(clipEl, 'width', clip.w); set(clipEl, 'height', clip.h);
  }
  lay.headings.forEach(function (h, i) {
    set(heads[i], 'x', h.x); set(heads[i], 'y', h.y); set(heads[i], 'font-size', h.size);
  });

  var copies = lay.placed.map(function (p) {
    var tpl = first[p.it.index];
    if (!tpl && !isLockup) return null;
    var el;
    if (tpl) el = tpl.cloneNode(true);
    else {
      var cell = placeCell(p);
      el = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', cell.cellSvg ? 'g' : 'image');
      el.setAttribute('class', cell.cellSvg ? 'lw-logo lw-vec' : 'lw-logo');
      el.setAttribute('data-canvas-input', 'logos:' + cell.index);
      if (cell.dim) el.setAttribute('opacity', cell.opacity);
      if (cell.cellSvg) el.innerHTML = cell.cellSvg;
      else {
        el.setAttribute('href', cell.href);
        el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        el.setAttribute('aria-label', cell.name);
        if (cell.grey) el.setAttribute('filter', 'url(#lw-grey)');
      }
    }
    var box = p.box || (_last.state.style && _last.state.style !== 'classic' ? styleCellBox(p.it, p.cell, _last.state.style) : logoBox(p.it, p.cell));
    var target = el.tagName.toLowerCase() === 'image' ? el : el.querySelector('svg');
    if (target) {
      target.setAttribute('x', f2(box.x));
      target.setAttribute('y', f2(box.y));
      target.setAttribute('width', f2(Math.max(0, box.w)));
      target.setAttribute('height', f2(Math.max(0, box.h)));
    }
    return el;
  });
  while (group.firstChild) group.removeChild(group.firstChild);
  copies.forEach(function (el) { if (el) group.appendChild(el); });
  if (hasLayers) {
    var platesEl = svg.querySelector('.lw-plates');
    var plateInner = (lay.plates || '').replace(/^<g class="lw-plates">|<\/g>$/g, '');
    if (platesEl) {
      staged.plates = { node: platesEl, html: platesEl.innerHTML };
      platesEl.innerHTML = plateInner;
    } else if (lay.plates) {
      platesEl = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
      platesEl.setAttribute('class', 'lw-plates');
      platesEl.innerHTML = plateInner;
      svg.insertBefore(platesEl, group);
      staged.addedPlates = platesEl;
    }
    var decoration = svg.querySelector('.lw-lockup');
    if (decoration) {
      staged.decoration = { node: decoration, html: decoration.innerHTML };
      decoration.innerHTML = (lay.decoration || '').replace(/^<g class="lw-lockup">|<\/g>$/g, '');
    } else if (lay.decoration) {
      decoration = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
      decoration.setAttribute('class', 'lw-lockup');
      decoration.innerHTML = lay.decoration.replace(/^<g class="lw-lockup">|<\/g>$/g, '');
      svg.appendChild(decoration);
      staged.addedDecoration = decoration;
    }
  }

  // A raster export draws the node's own box, scaled to the export's width: give
  // it the frame's shape for the export, so the picture fills the file. Only a
  // node with a laid-out box (a browser) has one to change.
  if (node !== svg && node.style && node.getBoundingClientRect && node.getBoundingClientRect().width > 0) {
    staged.node = { el: node, width: node.style.width, height: node.style.height };
    node.style.width = F.W + 'px';
    node.style.height = F.H + 'px';
  }
  _staged = staged;
}

// Put the canvas back as it was drawn: the same elements, the same attributes.
function unstage() {
  var s = _staged;
  _staged = null;
  if (!s) return;
  if (s.addedPlates) s.addedPlates.remove();
  if (s.plates) s.plates.node.innerHTML = s.plates.html;
  if (s.addedDecoration) s.addedDecoration.remove();
  if (s.decoration) s.decoration.node.innerHTML = s.decoration.html;
  if (s.node) { s.node.el.style.width = s.node.width; s.node.el.style.height = s.node.height; }
  while (s.group.firstChild) s.group.removeChild(s.group.firstChild);
  s.nodes.forEach(function (n) { s.group.appendChild(n); });
  for (var i = s.attrs.length - 1; i >= 0; i--) {
    var a = s.attrs[i];
    if (a[2] == null) a[0].removeAttribute(a[1]); else a[0].setAttribute(a[1], a[2]);
  }
}

function beforeExport(ctx) {
  // Alpha-capable raster formats: honour the "No BG" toggle so a transparent wall
  // exports with real transparency; otherwise fill with the chosen background so a
  // non-matching export aspect has no transparent margins. (Vector SVG keeps its
  // own background rect / transparency by design.)
  var alpha = ['png', 'webp'];
  if (alpha.indexOf(ctx.format) !== -1) {
    ctx.opts.background = _monolithBg || (_transparent ? 'transparent' : _bg);
  } else if (ctx.format === 'jpg' || ctx.format === 'jpeg') {
    // JPEG has no alpha - a "No background" wall would otherwise fall back to the
    // exporter's default (white). Give it an explicit colour instead.
    ctx.opts.background = _monolithBg || _bg;
  }
  // A previous export that never reached afterExport is put back first.
  unstage();
  restage(ctx);
}

function afterExport() { unstage(); }

// === lolly:shared tool-surface - generated from community/_shared/tool-surface.js; edit there and run pnpm run sync:shared ===
function surfaceHex(value, fallback) {
  if (value && typeof value === 'object' && Array.isArray(value.components)) {
    var space = value.colorSpace || 'srgb';
    if (space === 'srgb' && value.components.length === 3 && value.components.every(Number.isFinite)) {
      value = '#' + value.components.map(function (n) { return Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, '0'); }).join('');
    } else value = 'color(' + space + ' ' + value.components.join(' ') + ')';
  }
  if (host.color && typeof host.color.mix === 'function') {
    try {
      var normalized = host.color.mix(String(value), String(value), 0);
      if (normalized && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(normalized)) return normalized.slice(0, 7);
    } catch (_) { /* Try the plain hex form below. */ }
  }
  var match = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(value || '').trim());
  if (!match) return fallback;
  var hex = match[1];
  if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
  return '#' + hex.slice(0, 6).toLowerCase();
}

function surfaceMix(a, b, amount) {
  if (host.color && typeof host.color.mix === 'function') {
    try { return surfaceHex(host.color.mix(a, b, amount), a); } catch (_) { /* Use sRGB below. */ }
  }
  return '#' + [1, 3, 5].map(function (at) {
    var first = parseInt(a.slice(at, at + 2), 16);
    var last = parseInt(b.slice(at, at + 2), 16);
    return Math.round(first + (last - first) * amount).toString(16).padStart(2, '0');
  }).join('');
}

function surfaceContrast(a, b) {
  function luminance(hex) {
    var channels = [1, 3, 5].map(function (at) {
      var c = parseInt(hex.slice(at, at + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
  }
  var x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function surfaceReadable(preferred, ground, alternatives) {
  if (surfaceContrast(preferred, ground) >= 4.5) return preferred;
  var choices = alternatives.concat(['#111111', '#ffffff']);
  return choices.reduce(function (best, colour) {
    return surfaceContrast(colour, ground) > surfaceContrast(best, ground) ? colour : best;
  }, preferred);
}

function surfaceInk(ground, choices) {
  return choices.reduce(function (best, colour) {
    return surfaceContrast(colour, ground) > surfaceContrast(best, ground) ? colour : best;
  });
}

async function toolSurface(values, aliases, model, pageGround) {
  aliases = aliases || {};
  async function readToken(path) {
    try {
      if (host.tokens && typeof host.tokens.resolve === 'function') {
        return await host.tokens.resolve('{' + path + '}');
      }
      if (host.tokens && typeof host.tokens.get === 'function') {
        var set = await host.tokens.get();
        if (set && typeof set.resolve === 'function') return set.resolve('{' + path + '}');
      }
    } catch (_) { /* A tool without a design system still draws. */ }
    return null;
  }
  var colours = await Promise.all([
    readToken('color.semantic.primary'), readToken('color.semantic.on-primary'),
    readToken('color.semantic.surface'), readToken('color.semantic.text'),
  ]);
  colours = colours.map(function (c, i) { return surfaceHex(c, ['#2563eb', '#ffffff', '#f6f7f9', '#17232b'][i]); });
  var accentId = aliases.accent || 'accent';
  var primary = surfaceHex(values[accentId], colours[0]);
  var paper = surfaceHex(values[aliases.background || 'background'], colours[2]);
  var text = surfaceHex(values[aliases.ink || 'ink'], colours[3]);
  var ground = values.ground || 'tint';
  var strict = ground === 'surface' || ground === 'lead' || ground === 'ink';
  var fill = ground === 'lead' ? colours[0] : ground === 'ink' ? text
    : ground === 'surface' ? paper : surfaceMix(paper, primary, 0.1);
  if (strict && pageGround) fill = surfaceHex(pageGround, fill);
  var ink = ground === 'lead' ? colours[1] : ground === 'ink' ? paper : text;
  var accent = primary;
  var muted, edge, onAccent;
  var notices = {};
  if (strict) {
    var inkChoices = [colours[1], paper, text];
    ink = surfaceInk(fill, inkChoices);
    if (surfaceContrast(ink, fill) < 4.5) {
      notices.ground = { tone: 'warning', text: 'No colour in this design system reads well as text on this background.' };
    }
    var slots = await Promise.all([
      readToken('color.semantic.secondary'), readToken('color.semantic.muted'), readToken('color.semantic.edge'),
    ]);
    var accentInput = model && model.find(function (input) { return input.id === accentId; });
    var accentSet = accentInput ? accentInput.isDirty : surfaceHex(values[accentId], null) !== null;
    if (!accentSet) {
      var candidates = [surfaceHex(slots[0], null), colours[0], text];
      var candidate = candidates.find(function (colour) { return colour && surfaceContrast(colour, fill) >= 3; });
      accent = candidate || ink;
    }
    muted = surfaceHex(slots[1], ink);
    if (surfaceContrast(muted, fill) < 4.5) muted = ink;
    edge = surfaceHex(slots[2], ink);
    onAccent = surfaceInk(accent, inkChoices);
    if (surfaceContrast(accent, fill) < 3 || surfaceContrast(onAccent, accent) < 4.5) {
      var noticeId = !model || accentInput ? accentId : 'ground';
      // One notice an input. Where both would sit under the same input, the ink warning is kept: unreadable text matters more.
      if (!notices[noticeId]) notices[noticeId] = { tone: 'warning', text: 'This accent is hard to see on this background. Shapes keep the colour and text uses the ink.' };
    }
  } else {
    ink = surfaceReadable(ink, fill, [text, paper, colours[1]]);
    for (var amount = 0.1; surfaceContrast(accent, fill) < 4.5 && amount <= 1.01; amount += 0.1) {
      accent = surfaceMix(primary, ink, Math.min(1, amount));
    }
    onAccent = surfaceReadable(colours[1], accent, [fill, text, paper]);
  }
  var density = values.density || 'auto';
  var chars = JSON.stringify(['body', 'heading', 'subheading', 'quote', 'criteria', 'events', 'data',
    'directions', 'blocks', 'content', 'company', 'firstname', 'lastname', 'description', 'title']
    .map(function (key) { return values[key]; })).length;
  var spacing = density === 'compact' ? 0.78 : density === 'spacious' ? 1.16
    : density === 'comfortable' ? 1 : chars > 4500 ? 0.78 : chars > 2400 ? 0.9 : 1;
  var timing = await readToken('motion.duration.long');
  var ms = 700;
  if (typeof timing === 'number' && Number.isFinite(timing)) ms = timing;
  else if (timing && typeof timing === 'object' && typeof timing.value === 'number') {
    ms = timing.value * (timing.unit === 's' ? 1000 : 1);
  } else if (typeof timing === 'string') {
    var match = /^(\d+(?:\.\d+)?)(ms|s)$/.exec(timing.trim());
    if (match) ms = Number(match[1]) * (match[2] === 's' ? 1000 : 1);
  }
  var curve = await readToken('motion.curve.emphasised');
  if (!Array.isArray(curve) || curve.length !== 4 || !curve.every(Number.isFinite)
      || curve[0] < 0 || curve[0] > 1 || curve[2] < 0 || curve[2] > 1) curve = [0.2, 0, 0, 1];
  var result = {
    inputNotices: notices,
    surfaceGround: values.transparentBg === true || values.transparentBg === 'true' ? 'transparent' : fill,
    surfacePaper: fill,
    surfaceInk: ink,
    surfaceAccent: accent,
    surfaceOnAccent: onAccent,
    surfaceMuted: strict ? muted : surfaceMix(ink, fill, 0.22),
    surfaceEdge: strict ? edge : surfaceMix(fill, ink, 0.2),
    surfacePanel: strict ? fill : surfaceMix(fill, ink, 0.045),
    surfaceTint: strict ? fill : surfaceMix(fill, accent, 0.12),
    surfaceSpacing: String(spacing),
    surfaceEnterSeconds: String(Math.max(0, Math.min(3000, ms)) / 1000),
    surfaceCurve: curve.join(','),
  };
  result.surfaceAccentText = strict ? (surfaceContrast(accent, fill) >= 4.5 ? accent : ink) : '';
  return result;
}
// === /lolly:shared tool-surface ===

// BEGIN GENERATED LOCKUP SOLVER
// Generated from engine/src/lockup.ts by node scripts/build-logo-wall-lockup.ts.
"use strict";var LollyLockup=(()=>{var R=Object.defineProperty;var N=Object.getOwnPropertyDescriptor;var $=Object.getOwnPropertyNames;var D=Object.prototype.hasOwnProperty;var F=(t,e)=>{for(var n in e)R(t,n,{get:e[n],enumerable:!0})},A=(t,e,n,s)=>{if(e&&typeof e=="object"||typeof e=="function")for(let c of $(e))!D.call(t,c)&&c!==n&&R(t,c,{get:()=>e[c],enumerable:!(s=N(e,c))||s.enumerable});return t};var B=t=>A(R({},"__esModule",{value:!0}),t);var C={};F(C,{pickPlateGround:()=>T,solveLockup:()=>Y});var P=/^#[0-9a-f]{6}$/i;function z(t){let e=t.trim();if(/^#[0-9a-f]{3}$/i.test(e))return[parseInt(e[1]+e[1],16),parseInt(e[2]+e[2],16),parseInt(e[3]+e[3],16)];if(P.test(e))return[parseInt(e.slice(1,3),16),parseInt(e.slice(3,5),16),parseInt(e.slice(5,7),16)];let n=/^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)/i.exec(e);return n?[Number(n[1]),Number(n[2]),Number(n[3])]:null}function T(t,e,n=18){if(!e.length)return null;let s=t.colour?z(t.colour):null;for(let c of e){let o=c.trim().toLowerCase();if(o===t.surface)return null;if(P.test(o)&&s){let r=z(o);if(!r)continue;let p=s[0]-r[0],d=s[1]-r[1],h=s[2]-r[2];if(Math.sqrt(p*p+d*d+h*h)<=n)return null}}for(let c of e){let o=c.trim().toLowerCase();if(P.test(o))return o}for(let c of e){let o=c.trim().toLowerCase();if(o==="light")return"#ffffff";if(o==="dark")return"#000000"}return null}function k(t,e){if(!Number.isFinite(t)||t<0)throw new RangeError(`${e} must be finite and nonnegative`)}function g(t,e){if(k(t,e),t===0)throw new RangeError(`${e} must be positive`)}function H(t,e,n,s=0){let c=[],o=[],r=[],p=Math.max(...t.map(u=>u.clearSpace*u.relativeHeight)),d=t.map(u=>{let i=u.plate?u.plate.pad*u.relativeHeight:0;return{width:u.proportion*u.relativeHeight+2*i,height:u.relativeHeight+2*i,pad:i,radius:u.plate?.radius?u.plate.radius*u.relativeHeight:0}}),h=Math.max(...d.map(u=>n?u.width:u.height),e.divider?.length??0),l=0;for(let[u,i]of t.entries()){let a=i.proportion*i.relativeHeight,w=i.relativeHeight,f=d[u];if(u>0){let E=t[u-1],b=Math.max(e.gap,E.clearSpace*E.relativeHeight,i.clearSpace*i.relativeHeight);if(l+=b,e.divider){let{length:m,thickness:L,kind:v}=e.divider;v==="cross"?(o.push(n?{x:(h-m)/2,y:l,width:m,height:m,kind:"cross",strokeWidth:L}:{x:l,y:(h-m)/2,width:m,height:m,kind:"cross",strokeWidth:L}),l+=m+b):(o.push(n?{x:(h-m)/2,y:l,width:m,height:L,...v?{kind:v}:{}}:{x:l,y:(h-m)/2,width:L,height:m,...v?{kind:v}:{}}),l+=L+b)}}let M=n?(h-f.width)/2:l,U=n?l:(h-f.height)/2;i.plate&&r.push({id:i.id,index:s+u,x:M,y:U,width:f.width,height:f.height,radius:f.radius}),c.push({id:i.id,index:s+u,width:a,height:w,x:M+f.pad,y:U+f.pad}),l+=n?f.height:f.width}let x=n?h:l,y=n?l:h;return g(x,"layout.width"),g(y,"layout.height"),{marks:c,dividers:o,plates:r,width:x,height:y,clearSpace:p}}function S(t,e){return Math.min(e.width/t.width,e.height/t.height)}function I(t,e,n){let s=[],c=Math.floor(t.length/n),o=t.length%n,r=0;for(let p=0;p<n;p++){let d=r+c+(p<o?1:0);s.push(H(t.slice(r,d),e,!1,r)),r=d}return s}function W(t,e){let n=Math.max(...t.map(c=>c.width)),s={width:n,height:0,marks:[],dividers:[],plates:[],clearSpace:0};for(let[c,o]of t.entries()){c&&(s.height+=Math.max(e,t[c-1].clearSpace,o.clearSpace));let r=(n-o.width)/2,p=s.height;s.marks.push(...o.marks.map(d=>({...d,x:d.x+r,y:d.y+p}))),s.dividers.push(...o.dividers.map(d=>({...d,x:d.x+r,y:d.y+p}))),s.plates.push(...o.plates.map(d=>({...d,x:d.x+r,y:d.y+p}))),s.height+=o.height}return s}function Y(t,e,n,s){if(!["co-brand","endorse","expanded","versus","strip"].includes(e.kind))throw new RangeError("Unknown lockup arrangement");if(e.direction!==void 0&&!["auto","row","stack"].includes(e.direction))throw new RangeError("Unknown lockup direction");if(!Number.isFinite(n.x)||!Number.isFinite(n.y))throw new RangeError("Lockup position must be finite");if(k(n.width,"box.width"),k(n.height,"box.height"),!Number.isFinite(n.x+n.width)||!Number.isFinite(n.y+n.height))throw new RangeError("Lockup bounds must be finite");if(k(e.gap,"arrangement.gap"),e.gapY!==void 0&&k(e.gapY,"arrangement.gapY"),g(s.pixelsPerUnit,"measure.pixelsPerUnit"),s.millimetresPerUnit!==void 0&&g(s.millimetresPerUnit,"measure.millimetresPerUnit"),e.divider&&(g(e.divider.length,"divider.length"),g(e.divider.thickness,"divider.thickness"),e.divider.kind!==void 0&&!["rule","cross"].includes(e.divider.kind)))throw new RangeError("Unknown divider kind");let c=t.map((i,a)=>{if(g(i.proportion,`members[${a}].proportion`),g(i.relativeHeight,`members[${a}].relativeHeight`),k(i.clearSpace,`members[${a}].clearSpace`),i.plate&&(k(i.plate.pad,`members[${a}].plate.pad`),i.plate.radius!==void 0&&k(i.plate.radius,`members[${a}].plate.radius`)),i.minSize?.px!==void 0&&k(i.minSize.px,`members[${a}].minSize.px`),i.minSize?.mm!==void 0&&(k(i.minSize.mm,`members[${a}].minSize.mm`),s.millimetresPerUnit===void 0))throw new RangeError(`${i.id}: a minimum in mm needs measure.millimetresPerUnit`);return Math.max((i.minSize?.px??0)/s.pixelsPerUnit,(i.minSize?.mm??0)/(s.millimetresPerUnit??1))});if(!t.length)return{ok:!0,direction:"row",scale:0,marks:[],dividers:[]};let o=H(t,e,!1),r=S(o,n),p="row";if(e.kind==="strip")for(let i=2;i<=t.length;i++){let a=W(I(t,e,i),e.gapY??e.gap),w=S(a,n);w>r&&(o=a,r=w,p="rows")}else if(e.direction!=="row"){let i=H(t,e,!0),a=S(i,n);(e.direction==="stack"||a>r)&&(o=i,r=a,p="stack")}k(r,"layout.scale");let d=t.flatMap((i,a)=>{let w=r*i.relativeHeight,f=c[a];return w<f?[{id:i.id,index:a,drawnHeight:w,minimumHeight:f,minSize:{...i.minSize}}]:[]});if(d.length)return{ok:!1,code:"lockup.minimum",failures:d};let h=n.x+(n.width-o.width*r)/2,l=n.y+(n.height-o.height*r)/2,x=i=>({...i,x:h+i.x*r,y:l+i.y*r,width:i.width*r,height:i.height*r}),y=o.dividers.map(i=>{let a=x(i);return i.strokeWidth!==void 0&&(a.strokeWidth=i.strokeWidth*r),a}),u=o.plates.map(i=>({...x(i),radius:i.radius*r}));return{ok:!0,direction:p,scale:r,marks:o.marks.map(x),dividers:y,...u.length?{plates:u}:{}}}return B(C);})();
// END GENERATED LOCKUP SOLVER
