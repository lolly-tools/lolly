/**
 * Wordmark - type a word, get a pure-path vector wordmark.
 *
 * The whole render is host.* data: host.tokens names the brand's font family
 * ({font.brand} / {font.mono}), host.text.fontUrl (v1.60) resolves that family
 * to an actual font file (plus the variable-axis settings for the requested
 * weight), and host.text.toPath (HarfBuzz) shapes the run into SVG <path>
 * elements for both title and optional subtitle. The preview IS the export -
 * true outlines, so SVG/PDF/EMF/EPS/DXF need no font installed to view, and
 * the same code renders headlessly in the CLI/TUI.
 *
 * When either method is missing (older host) or the resolved font lacks a
 * glyph for some character (toPath's notdef count), outlining would draw tofu -
 * so we fall back to a live <text> element and say why in `wmWarning` instead
 * of silently exporting blanks.
 */

var FALLBACK_FAMILY = 'SUSE';
var VALID_STYLES = ['clean', 'editorial-caps', 'rule-above', 'rule-below', 'framed', 'pill-badge', 'accent-dot'];
var VALID_CASES = ['as-typed', 'upper', 'lower'];
var VALID_ALIGNS = ['left', 'center', 'right'];

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function fmt(n) { return Math.round(n * 100) / 100; }

function num(v, dflt) { var n = Number(v); return Number.isFinite(n) ? n : dflt; }

function pickOne(v, list, dflt) {
  return list.indexOf(v) >= 0 ? v : dflt;
}

function resolveColor(v, dflt) {
  if (typeof v === 'string') {
    var trimmed = v.trim();
    if (trimmed && trimmed.indexOf('{') !== 0) return trimmed;
  }
  return dflt;
}

function applyCase(text, textCase) {
  if (textCase === 'upper') return text.toUpperCase();
  if (textCase === 'lower') return text.toLowerCase();
  return text;
}

function parseHex(hex) {
  if (typeof hex !== 'string') return null;
  var s = hex.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) {
    s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  }
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
  ];
}

function relLuminance(rgb) {
  var c = rgb.map(function (v) {
    var x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrastRatio(host, a, b) {
  try {
    if (host && host.color && typeof host.color.contrast === 'function') {
      var r = host.color.contrast(a, b);
      if (typeof r === 'number' && Number.isFinite(r)) return r;
    }
  } catch (e) { /* use local fallback */ }
  var ra = parseHex(a);
  var rb = parseHex(b);
  if (!ra || !rb) return 1;
  var la = relLuminance(ra);
  var lb = relLuminance(rb);
  var hi = Math.max(la, lb);
  var lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

function pickContrastInk(host, bg) {
  var onLight = contrastRatio(host, '#111111', bg);
  var onDark = contrastRatio(host, '#ffffff', bg);
  return onDark >= onLight ? '#ffffff' : '#111111';
}

function hasComplexChars(s) {
  return /[\u200d\u20e3\u2190-\u2bff\u3030\u303d\u3297\u3299\ud800-\udfff\ufe0f]/.test(s);
}

// HarfBuzz applies kern + standard ligatures by default, so "Standard" passes
// nothing; the toggles map to the classic OpenType tags.
function featuresFor(sel) {
  if (sel === 'liga-off') return ['liga=0', 'clig=0'];
  if (sel === 'salt') return ['salt=1'];
  return undefined;
}

// {font.brand} / {font.mono} -> family name. Unresolvable (blank brand, host
// without tokens) falls back to the platform face rather than failing.
async function familyFor(host, kind) {
  var ref = kind === 'mono' ? '{font.mono}' : '{font.brand}';
  try {
    if (host && host.tokens && host.tokens.resolve) {
      var fam = await host.tokens.resolve(ref);
      if (typeof fam === 'string' && fam && fam.indexOf('{') !== 0) return fam;
    }
  } catch (e) { /* keep the fallback */ }
  return FALLBACK_FAMILY;
}

function alignOffset(align, containerW, itemW) {
  if (align === 'left') return 0;
  if (align === 'right') return containerW - itemW;
  return (containerW - itemW) / 2;
}

function composeSvg(host, opts) {
  var style = opts.style;
  var align = opts.align;
  var size = opts.size;
  var color = opts.color;
  var accent = opts.accent;
  var extraPad = opts.padding;
  var title = opts.title;
  var subheading = opts.subheading;
  var tw = opts.titleW;
  var th = opts.titleH;
  var sw = opts.subW || 0;
  var sh = opts.subH || 0;
  var hasSub = Boolean(subheading && opts.drawSub);
  var ariaText = subheading ? (title + ' - ' + subheading) : title;

  var isPill = style === 'pill-badge';
  var isFramed = style === 'framed';
  var isRuleAbove = style === 'rule-above';
  var isRuleBelow = style === 'rule-below';
  var isDot = style === 'accent-dot';
  var isEditorial = style === 'editorial-caps';

  var titleInk = isPill ? pickContrastInk(host, accent) : color;

  var dotR = isDot ? Math.max(4, Math.min(size * 0.11, th * 0.22)) : 0;
  var dotGap = isDot ? Math.max(4, size * 0.08) : 0;
  var titleRowW = tw + (isDot ? (dotGap + dotR * 2) : 0);
  var contentW = Math.max(titleRowW, hasSub ? sw : 0);

  var y = 0;
  var layers = [];

  if (isRuleAbove) {
    var rAboveW = Math.max(size * 0.45, Math.min(contentW * 0.42, size * 1.45));
    var rAboveH = Math.max(3, size * 0.045);
    var rAboveX = alignOffset(align, contentW, rAboveW);
    layers.push(
      '<rect x="' + fmt(rAboveX) + '" y="' + fmt(y) + '" width="' + fmt(rAboveW)
      + '" height="' + fmt(rAboveH) + '" fill="' + esc(accent) + '"/>'
    );
    y += rAboveH + size * 0.18;
  }

  var titleRowX = alignOffset(align, contentW, titleRowW);
  layers.push(opts.drawTitle(titleRowX, y, titleInk));

  if (isDot) {
    var dotCx = titleRowX + tw + dotGap + dotR;
    var dotCy = y + (typeof opts.dotOffsetY === 'number' ? opts.dotOffsetY : (th - dotR));
    layers.push(
      '<circle cx="' + fmt(dotCx) + '" cy="' + fmt(dotCy) + '" r="' + fmt(dotR)
      + '" fill="' + esc(accent) + '"/>'
    );
  }

  y += th;

  if (isRuleBelow) {
    y += size * 0.16;
    var rBelowW = hasSub
      ? Math.max(size * 0.5, Math.min(contentW * 0.48, size * 1.5))
      : Math.max(contentW * 0.65, size * 0.6);
    var rBelowH = Math.max(3, size * 0.055);
    var rBelowX = alignOffset(align, contentW, rBelowW);
    layers.push(
      '<rect x="' + fmt(rBelowX) + '" y="' + fmt(y) + '" width="' + fmt(rBelowW)
      + '" height="' + fmt(rBelowH) + '" fill="' + esc(accent) + '"/>'
    );
    y += rBelowH;
    if (hasSub) y += size * 0.18;
  } else if (hasSub) {
    y += size * (isEditorial ? 0.22 : 0.18);
  }

  if (hasSub) {
    var subX = alignOffset(align, contentW, sw);
    layers.push(opts.drawSub(subX, y, titleInk));
    y += sh;
  }

  var contentH = y;

  // Frame / pill geometry wraps the composed stack with balanced breathing room.
  var padX = 0;
  var padY = 0;
  var outerX = 0;
  var outerY = 0;
  var backdrop = '';

  if (isPill) {
    var pillPadX = Math.max(size * 0.48, 36) + extraPad * 0.6;
    var pillPadY = Math.max(size * 0.24, 20) + extraPad * 0.4;
    var pillW = contentW + pillPadX * 2;
    var pillH = contentH + pillPadY * 2;
    var pillR = pillH / 2;
    backdrop = '<rect x="' + fmt(-pillPadX) + '" y="' + fmt(-pillPadY)
      + '" width="' + fmt(pillW) + '" height="' + fmt(pillH)
      + '" rx="' + fmt(pillR) + '" ry="' + fmt(pillR) + '" fill="' + esc(accent) + '"/>';
    outerX = Math.max(size * 0.06, 8) + extraPad * 0.4;
    outerY = Math.max(size * 0.06, 8) + extraPad * 0.4;
    padX = pillPadX;
    padY = pillPadY;
  } else if (isFramed) {
    var strokeW = Math.max(1.5, size * 0.02);
    var framePadX = Math.max(size * 0.34, 24) + extraPad * 0.5;
    var framePadY = Math.max(size * 0.26, 20) + extraPad * 0.5;
    var frameW = contentW + framePadX * 2;
    var frameH = contentH + framePadY * 2;
    backdrop = '<rect x="' + fmt(-framePadX) + '" y="' + fmt(-framePadY)
      + '" width="' + fmt(frameW) + '" height="' + fmt(frameH)
      + '" fill="none" stroke="' + esc(accent) + '" stroke-width="' + fmt(strokeW) + '"/>';
    outerX = strokeW + Math.max(size * 0.08, 10) + extraPad * 0.5;
    outerY = strokeW + Math.max(size * 0.08, 10) + extraPad * 0.5;
    padX = framePadX;
    padY = framePadY;
  } else if (isEditorial) {
    padX = size * 0.34 + extraPad;
    padY = size * 0.28 + extraPad;
  } else {
    padX = size * 0.14 + extraPad;
    padY = size * 0.14 + extraPad;
  }

  var vbX = -(padX + outerX);
  var vbY = -(padY + outerY);
  var vbW = contentW + (padX + outerX) * 2;
  var vbH = contentH + (padY + outerY) * 2;

  return '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="'
    + fmt(vbX) + ' ' + fmt(vbY) + ' ' + fmt(vbW) + ' ' + fmt(vbH)
    + '" role="img" aria-label="' + esc(ariaText) + '">'
    + backdrop
    + layers.join('')
    + '</svg>';
}

// Honest fallback: live <text> run(s) (needs the font at view time). Width is a
// rough estimate - the preview stays usable and wmWarning explains what happened.
function textSvg(host, opts) {
  var title = opts.title;
  var subheading = opts.subheading;
  var family = opts.family;
  var weight = opts.weight;
  var size = opts.size;
  var tracking = opts.tracking;
  var subSize = opts.subSize;
  var subTracking = opts.subTracking;
  var subWeight = opts.subWeight;
  var titleW = Math.max(size * 1.4, title.length * (size * 0.62 + Math.max(0, tracking)));
  var titleH = size * 1.15;
  var subW = subheading ? Math.max(subSize * 2, subheading.length * (subSize * 0.65 + Math.max(0, subTracking))) : 0;
  var subH = subheading ? subSize * 1.25 : 0;

  return composeSvg(host, {
    style: opts.style,
    align: opts.align,
    size: size,
    color: opts.color,
    accent: opts.accent,
    padding: opts.padding,
    title: title,
    subheading: subheading,
    titleW: titleW,
    titleH: titleH,
    subW: subW,
    subH: subH,
    dotOffsetY: size * 0.9 - Math.max(4, Math.min(size * 0.11, titleH * 0.22)),
    drawTitle: function (x, y, ink) {
      return '<text x="' + fmt(x) + '" y="' + fmt(y + size * 0.92) + '"'
        + ' font-family="' + esc(family) + '" font-size="' + fmt(size) + '" font-weight="' + weight + '"'
        + ' letter-spacing="' + fmt(tracking) + '" fill="' + esc(ink) + '">' + esc(title) + '</text>';
    },
    drawSub: subheading ? function (x, y, ink) {
      return '<text x="' + fmt(x) + '" y="' + fmt(y + subSize * 0.92) + '"'
        + ' font-family="' + esc(family) + '" font-size="' + fmt(subSize) + '" font-weight="' + subWeight + '"'
        + ' letter-spacing="' + fmt(subTracking) + '" fill="' + esc(ink) + '" fill-opacity="0.78">' + esc(subheading) + '</text>';
    } : null,
  });
}

// One-entry memo: shaping is cheap but not free, and an unchanged input (a
// re-render that didn't touch any field) should return the same SVG untouched.
var _memoKey = null;
var _memoResult = null;

async function compute(host, args) {
  var key = JSON.stringify(args);
  if (key === _memoKey) return _memoResult;

  // Hard cap (manifest maxLength mirror): URL mode / headless renders bypass the
  // input UI, and the output viewBox scales with text length * size.
  var rawText = (typeof args.text === 'string' && args.text.trim()) ? args.text.trim().slice(0, 120) : 'Wordmark';
  var rawSubtitle = (typeof args.subheading === 'string' && args.subheading.trim()) ? args.subheading.trim().slice(0, 160) : '';
  var style = pickOne(args.style, VALID_STYLES, 'clean');
  var textCase = pickOne(args.textCase, VALID_CASES, 'as-typed');
  var align = pickOne(args.align, VALID_ALIGNS, 'center');
  var size = Math.min(1000, Math.max(8, num(args.size, 160)));
  var rawTracking = Math.max(-size / 4, Math.min(size, num(args.tracking, 0)));
  var weight = Math.min(900, Math.max(100, Math.round(num(args.weight, 600) / 100) * 100));
  var padding = Math.min(300, Math.max(0, num(args.padding, 0)));
  var color = resolveColor(args.color, '#111111');
  var accent = resolveColor(args.accent, color);
  var features = featuresFor(args.features);

  var effectiveCase = (textCase === 'as-typed' && style === 'editorial-caps') ? 'upper' : textCase;
  var title = applyCase(rawText, effectiveCase);
  var subheading = rawSubtitle ? applyCase(rawSubtitle, effectiveCase) : '';
  var tracking = style === 'editorial-caps' ? Math.max(rawTracking, Math.round(size * 0.14)) : rawTracking;

  var subSize = Math.max(12, Math.round(size * 0.22));
  var subTracking = style === 'editorial-caps' ? Math.round(subSize * 0.28) : Math.round(subSize * 0.14);
  var subWeight = Math.max(400, Math.min(600, weight >= 700 ? weight - 200 : weight >= 500 ? 500 : 400));

  var family = await familyFor(host, args.font);
  var fallbackOpts = {
    style: style,
    align: align,
    family: family,
    weight: weight,
    size: size,
    tracking: tracking,
    subSize: subSize,
    subTracking: subTracking,
    subWeight: subWeight,
    color: color,
    accent: accent,
    padding: padding,
    title: title,
    subheading: subheading,
  };

  var result;
  try {
    if (!host || !host.text || !host.text.fontUrl || !host.text.toPath) {
      throw new Error('this host cannot resolve fonts (host.text.fontUrl unavailable)');
    }
    if (hasComplexChars(title) || (subheading && hasComplexChars(subheading))) {
      result = { svgContent: textSvg(host, fallbackOpts), wmWarning: '' };
      _memoKey = key; _memoResult = result; return result;
    }

    var f = await host.text.fontUrl(family, { weight: weight });
    if (!f || !f.url) throw new Error('no font file found for "' + family + '"');

    var run = await host.text.toPath({
      text: title,
      fontUrl: f.url,
      fontSize: size,
      letterSpacing: tracking,
      variations: f.variations,
      features: features,
    });
    if (!run || !run.bbox || !run.d) throw new Error('nothing to outline');

    var subRun = null;
    if (subheading) {
      var sf = (subWeight === weight) ? f : await host.text.fontUrl(family, { weight: subWeight });
      if (!sf || !sf.url) sf = f;
      subRun = await host.text.toPath({
        text: subheading,
        fontUrl: sf.url,
        fontSize: subSize,
        letterSpacing: subTracking,
        variations: sf.variations,
        features: features,
      });
      if (!subRun || !subRun.bbox || !subRun.d) throw new Error('nothing to outline for subheading');
    }

    var totalNotdef = (run.notdef || 0) + (subRun ? (subRun.notdef || 0) : 0);
    if (totalNotdef > 0) {
      result = {
        svgContent: textSvg(host, fallbackOpts),
        wmWarning: totalNotdef + ' character' + (totalNotdef === 1 ? '' : 's') + ' missing from ' + family
          + ' - showing live text instead of outlines, so exports need the font installed.',
      };
    } else if (style === 'clean' && !subheading && padding === 0) {
      // Exact 1.0.3 output path so default saved wordmarks render identically.
      var pad = size * 0.12;
      var b = run.bbox;
      result = {
        svgContent: '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="'
          + fmt(b.x1 - pad) + ' ' + fmt(b.y1 - pad) + ' ' + fmt((b.x2 - b.x1) + pad * 2) + ' ' + fmt((b.y2 - b.y1) + pad * 2)
          + '" role="img" aria-label="' + esc(title) + '">'
          + '<path fill="' + esc(color) + '" d="' + run.d + '"/></svg>',
        wmWarning: '',
      };
    } else {
      var tb = run.bbox;
      var tw = tb.x2 - tb.x1;
      var th = tb.y2 - tb.y1;
      var sb = subRun ? subRun.bbox : null;
      var sw = sb ? (sb.x2 - sb.x1) : 0;
      var sh = sb ? (sb.y2 - sb.y1) : 0;
      var dotR = Math.max(4, Math.min(size * 0.11, th * 0.22));
      // Baseline sits at y=0 in HarfBuzz outlines; clamp cleanly inside title box.
      var dotOffsetY = (tb.y1 < 0 && tb.y2 >= 0)
        ? Math.max(dotR, -tb.y1 - dotR)
        : (th - dotR);

      result = {
        svgContent: composeSvg(host, {
          style: style,
          align: align,
          size: size,
          color: color,
          accent: accent,
          padding: padding,
          title: title,
          subheading: subheading,
          titleW: tw,
          titleH: th,
          subW: sw,
          subH: sh,
          dotOffsetY: dotOffsetY,
          drawTitle: function (x, y, ink) {
            return '<g transform="translate(' + fmt(x - tb.x1) + ' ' + fmt(y - tb.y1) + ')">'
              + '<path fill="' + esc(ink) + '" d="' + run.d + '"/></g>';
          },
          drawSub: subRun ? function (x, y, ink) {
            return '<g transform="translate(' + fmt(x - sb.x1) + ' ' + fmt(y - sb.y1) + ')">'
              + '<path fill="' + esc(ink) + '" fill-opacity="0.78" d="' + subRun.d + '"/></g>';
          } : null,
        }),
        wmWarning: '',
      };
    }
  } catch (err) {
    result = {
      svgContent: textSvg(host, fallbackOpts),
      wmWarning: 'Could not outline "' + family + '" (' + ((err && err.message) || 'unknown error')
        + ') - showing live text, so exports need the font installed.',
    };
  }

  _memoKey = key;
  _memoResult = result;
  return result;
}

function values(model) {
  return Object.fromEntries(model.map(function (i) { return [i.id, i.value]; }));
}

async function onInit(ctx) { return compute(ctx.host, values(ctx.model)); }
async function onInput(ctx) { return compute(ctx.host, values(ctx.model)); }
