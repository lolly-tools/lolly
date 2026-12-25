// === lolly:shared brand-logo - generated from community/_shared/brand-logo.js; edit there and run pnpm run sync:shared ===
// Resolve only slots declared by the active design system. Catalogue tags describe
// available artwork; they do not say which identity the person selected.
async function resolveBrandLogo(dark, mono) {
  if (!host.tokens || !host.tokens.resolve || !host.assets || !host.assets.get) return null;
  var suffix = dark ? '-reverse' : '';
  var treatments = mono ? ['mono', 'primary'] : ['primary', 'mono'];
  for (var t = 0; t < treatments.length; t++) {
    for (var o = 0; o < 2; o++) {
      var variant = (o ? 'vertical-' : 'horizontal-') + treatments[t] + suffix;
      try {
        var id = await host.tokens.resolve('{asset.logo.' + variant + '}');
        if (typeof id !== 'string' || !id.trim() || id.indexOf('{') !== -1) continue;
        var asset = await host.assets.get(id);
        if (asset && typeof asset.url === 'string' && asset.url) return asset;
      } catch { /* Try another declared slot on the same background. */ }
    }
  }
  return null;
}

var _lastBrandLogoWarning = '';
function brandLogoWarning(missing) {
  var message = missing
    ? 'A logo for this background is unavailable in the active design system. Add a matching mark in Logos, or turn off the logo.'
    : '';
  if (message && message !== _lastBrandLogoWarning && host.log) host.log('warn', message);
  _lastBrandLogoWarning = message;
  return message;
}
// === /lolly:shared brand-logo ===

/* global host */
/**
 * Stationery hooks.
 *
 * Turns the chosen piece into everything the logic-less template prints: the
 * trim size, the resolved colour set, the contact lines that are not empty,
 * and the brand lockup.
 *
 * The trim is the point of this tool. Each `piece` option carries width /
 * height / unit in the manifest, which is what the shell reads to set the
 * export size (views/export-size.ts), so a card really does export as an
 * 85 x 55 mm page. The same numbers are stamped on the root element here, so
 * the rendered markup says what it was drawn for and a test can read it back.
 *
 * The lockup follows the active design system's logo tokens. When a matching
 * mark is unavailable, the company name remains as the wordmark and a preview
 * notice explains how to add a logo or turn the logo off.
 */

// === lolly:rules - generated from community/stationery/rules.json; edit rules.json and run node scripts/compile-tool-rules.ts ===
var TOOL_RULES = {
  "version": 1,
  "uses": [
    "shape-classes"
  ],
  "shared": {
    "shape-classes": {
      "version": 1,
      "description": "Canvas shape classes chosen from width divided by height.",
      "classes": [
        {
          "id": "tall",
          "maxAspect": 0.85
        },
        {
          "id": "square",
          "minAspect": 0.85,
          "maxAspect": 1.2
        },
        {
          "id": "wide",
          "minAspect": 1.2,
          "maxAspect": 2.2
        },
        {
          "id": "banner",
          "minAspect": 2.2
        }
      ]
    }
  },
  "kinds": {
    "business-card-front": {
      "trim": {
        "width": 85,
        "height": 55,
        "unit": "mm"
      },
      "holds": {
        "trim": true,
        "oneLineName": false
      }
    },
    "business-card-back": {
      "trim": {
        "width": 85,
        "height": 55,
        "unit": "mm"
      },
      "holds": {
        "trim": true,
        "oneLineName": false
      }
    },
    "letterhead": {
      "trim": {
        "width": 210,
        "height": 297,
        "unit": "mm"
      },
      "holds": {
        "trim": true,
        "oneLineName": false
      }
    },
    "comp-slip": {
      "trim": {
        "width": 210,
        "height": 99,
        "unit": "mm"
      },
      "holds": {
        "trim": true,
        "oneLineName": false
      }
    },
    "name-badge": {
      "trim": {
        "width": 90,
        "height": 60,
        "unit": "mm"
      },
      "holds": {
        "trim": true,
        "oneLineName": true,
        "minNamePx": 12
      },
      "overflow": {
        "fullName": [
          "shrink",
          "refuse"
        ]
      }
    },
    "email-signature": {
      "trim": {
        "width": 600,
        "height": 180,
        "unit": "px"
      },
      "holds": {
        "trim": true,
        "oneLineName": true,
        "minNamePx": 12
      },
      "overflow": {
        "fullName": [
          "shrink",
          "refuse"
        ]
      }
    }
  }
};
// === /lolly:rules ===

var PX_PER_MM = 96 / 25.4;
var _lastRefusal = '';

// Every piece, in millimetres (or px for screen pieces). Keys are the `piece`
// values and must stay in step with the manifest's option list.
var PIECES = {
  'business-card-front': { w: 85, h: 55, unit: 'mm', kind: 'card', face: 'front' },
  'business-card-back': { w: 85, h: 55, unit: 'mm', kind: 'card', face: 'back' },
  letterhead: { w: 210, h: 297, unit: 'mm', kind: 'letterhead', face: 'front' },
  'comp-slip': { w: 210, h: 99, unit: 'mm', kind: 'slip', face: 'front' },
  'name-badge': { w: 90, h: 60, unit: 'mm', kind: 'badge', face: 'front' },
  'email-signature': { w: 600, h: 180, unit: 'px', kind: 'signature', face: 'front' },
};

var DEFAULT_PIECE = 'business-card-front';
var STYLES = { classic: true, sanctuary: true, swiss: true, editorial: true, bold: true, minimal: true };
var EDGE_STYLES = { brand: true, sharp: true, hairline: true, accent: true, none: true };

// Fallbacks for every colour input. A colour default is a token alias that
// resolves to '' on a brand with no tokens, so each one needs a literal here.
var INK_FALLBACK = '#17232b';
var PAPER_FALLBACK = '#ffffff';
var ACCENT_FALLBACK = '#1f5f52';

function _str(v) {
  return String(v == null ? '' : v).trim();
}

// Accept #rgb, #rgba, #rrggbb or #rrggbbaa (with or without the hash); anything
// else takes the fallback, so a blank token alias can never paint a transparent
// sheet. The alpha digits are READ AND DROPPED rather than refused: a brand
// token carrying alpha resolves to an 8-digit hex (engine colorToHex ->
// rgbaToHex), and rejecting it would silently swap the brand's own ink for the
// literal fallback below. Paper has no alpha, so opaque is the honest reading.
function _hex(v, fallback) {
  var m = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(_str(v));
  if (!m) return fallback;
  var h = m[1].toLowerCase();
  if (h.length < 6) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return '#' + h.slice(0, 6);
}

function _rgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

// Straight 8-bit blend. Not perceptual, but these are hairlines and muted
// lines derived from the user's own two colours, so a plain mix reads right on
// a light paper and on a dark one.
function _mix(a, b, t) {
  var A = _rgb(a);
  var B = _rgb(b);
  var out = '#';
  for (var i = 0; i < 3; i++) {
    var v = Math.max(0, Math.min(255, Math.round(A[i] + (B[i] - A[i]) * t)));
    out += (v < 16 ? '0' : '') + v.toString(16);
  }
  return out;
}

// The two inks the tool can put on a coloured field.
var PALE_INK = '#ffffff';
var DARK_INK = '#111417';

// WCAG relative luminance and contrast ratio.
function _relLum(hex) {
  var c = _rgb(hex);
  function lin(i) {
    var v = c[i] / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }
  return 0.2126 * lin(0) + 0.7152 * lin(1) + 0.0722 * lin(2);
}

function _contrast(a, b) {
  var la = _relLum(a);
  var lb = _relLum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Which ink reads on a given surface - used for the card back, which prints on
// the accent rather than on the paper. MEASURED, not thresholded: the point
// where white stops beating near-black is a luminance around 0.19, not 0.5, so
// a threshold at the halfway mark puts white on every mid tone (white on a mid
// grey is about 2.8:1). Comparing the two real ratios needs no constant and is
// right at every point on the ramp.
function _onColor(hex) {
  return _contrast(PALE_INK, hex) >= _contrast(DARK_INK, hex) ? PALE_INK : DARK_INK;
}

// A surface that wants the pale ink wants the reversed lockup. One decision, so
// the logo polarity can never disagree with the type printed beside it.
function _isDark(hex) { return _onColor(hex) === PALE_INK; }

// The ink for type printed on the accent: the brand's own pairing when it has one
// and it reads, otherwise the measured one. An accent the person chose themselves
// may not suit the pairing, so the pairing has to earn its place each time.
async function _inkOnAccent(accent) {
  var measured = _onColor(accent);
  if (!host.tokens || !host.tokens.resolve) return measured;
  try {
    var paired = _hex(await host.tokens.resolve('{color.semantic.on-primary}'), '');
    return paired && _contrast(paired, accent) >= 4.5 ? paired : measured;
  } catch (e) {
    return measured;
  }
}
async function brandLogoUrl(dark, mono) {
  var asset = await resolveBrandLogo(dark, mono);
  return asset ? asset.url : '';
}

function _lines(list) {
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var s = _str(list[i]);
    if (s) out.push({ text: s });
  }
  return out;
}

async function _build(args) {
  var pieceId = Object.prototype.hasOwnProperty.call(PIECES, _str(args.piece))
    ? _str(args.piece)
    : DEFAULT_PIECE;
  var piece = PIECES[pieceId];
  var style = Object.prototype.hasOwnProperty.call(STYLES, _str(args.style))
    ? _str(args.style)
    : 'classic';
  var edgeStyle = Object.prototype.hasOwnProperty.call(EDGE_STYLES, _str(args.edgeStyle))
    ? _str(args.edgeStyle)
    : 'brand';

  var ink = _hex(args.color, INK_FALLBACK);
  var paper = _hex(args.background, PAPER_FALLBACK);
  var accent = _hex(args.accent, ACCENT_FALLBACK);
  var isBack = piece.face === 'back';
  // Engine-injected boolean (render.transparentBg in the manifest). Only the
  // painted sheet goes transparent - `surface` (below) still carries the real
  // hex so mutedColor/ruleColor keep mixing against a colour, not the string
  // 'transparent'.
  var transparent = args.transparentBg === true || args.transparentBg === 'true';

  // The card back prints on the accent field; every other piece prints on the
  // paper. Everything downstream reads `surface` / `surfaceInk`, so one branch
  // here settles the whole sheet.
  var surface = args._surfacePaper || (isBack ? accent : paper);
  var surfaceInk = args._surfaceInk || (isBack ? await _inkOnAccent(accent) : ink);
  var isBoldBand = style === 'bold' && !isBack;
  var boldBandBg = args._surfaceAccent || (isBack ? surface : accent);
  var candidateOnAccent = _hex(args._surfaceOnAccent, '');
  var boldBandInk = candidateOnAccent && _contrast(candidateOnAccent, boldBandBg) >= 4.5
    ? candidateOnAccent
    : _onColor(boldBandBg);

  var first = _str(args.firstname);
  var last = _str(args.lastname);
  var fullName = (first + ' ' + last).trim();
  var company = _str(args.company);
  var url = _str(args.url);

  var out = {
    pieceId: pieceId,
    pieceKind: piece.kind,
    isCard: piece.kind === 'card',
    isBack: isBack,
    isLetterhead: piece.kind === 'letterhead',
    isSlip: piece.kind === 'slip',
    isBadge: piece.kind === 'badge',
    isSignature: piece.kind === 'signature',
    trimW: piece.w,
    trimH: piece.h,
    trimUnit: piece.unit,
    style: style,
    edgeStyle: edgeStyle,
    hasCustomStyle: style !== 'classic',
    hasCustomEdgeStyle: edgeStyle !== 'brand',
    isBoldBand: isBoldBand,
    boldBandBg: boldBandBg,
    boldBandInk: boldBandInk,
    onAccentColor: boldBandInk,

    inkColor: surfaceInk,
    // The `--st-paper` value the template paints .st-piece with - the only
    // place the sheet's background comes from (styles.css: background: var(--st-paper)).
    paperColor: transparent ? 'transparent' : surface,
    accentColor: isBack ? surfaceInk : accent,
    mutedColor: _mix(surfaceInk, surface, 0.4),
    ruleColor: _mix(surfaceInk, surface, 0.82),

    fullName: fullName,
    jobTitleText: _str(args.jobTitle),
    companyName: company,
    taglineText: _str(args.tagline),
    // The letter, with its line endings normalised before the markdown helper
    // sees it. The helper splits blocks on /\n{2,}/ and lines on '\n', so a
    // CRLF paste (a letter drafted in Word or Outlook, which is most of them)
    // leaves a stray \r between the two newlines: every paragraph break and
    // every bullet list collapses into one run of <br>. Trailing spaces go too,
    // for the same reason - '- item \r' is still a bullet, ' \r' alone is not.
    letterBody: String(args.body == null ? '' : args.body)
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+$/gm, ''),
    // The wordmark stands in for a logo asset, so it names the organisation
    // first and only falls back to the person when there is no company.
    wordmark: company || fullName,
    // Card front: the three lines a card carries. Letterhead and slip: one
    // footer line, because a footer that wraps stops being a footer.
    contactLines: _lines([args.email, args.phone, url]),
    footerLine: _lines([args.address, args.email, args.phone, url])
      .map(function (l) { return l.text; })
      .join(' · '),
    error: '',
  };

  var wantLogo = args.brandLogo !== false;
  // On a bold accent band the logo sits on boldBandBg, so its polarity follows
  // boldBandInk and asks for the one-colour lockup first.
  var logoInk = isBoldBand ? boldBandInk : surfaceInk;
  var reversed = _contrast(PALE_INK, logoInk) < _contrast(DARK_INK, logoInk);
  out.logoUrl = wantLogo ? await brandLogoUrl(reversed, isBack || isBoldBand) : '';
  out._logoWarning = brandLogoWarning(wantLogo && !out.logoUrl);
  out.hasLogo = Boolean(out.logoUrl);

  var pieceRule = (TOOL_RULES.kinds && TOOL_RULES.kinds[pieceId]) || {};
  var holds = pieceRule.holds || {};
  var trimWpx = piece.unit === 'mm' ? piece.w * PX_PER_MM : piece.w;
  var trimHpx = piece.unit === 'mm' ? piece.h * PX_PER_MM : piece.h;
  var nameFitsOneLine = true;
  var refused = false;
  var refusalReason = '';
  if (holds.oneLineName && fullName) {
    var minNamePx = typeof holds.minNamePx === 'number' ? holds.minNamePx : 12;
    var availWpx = Math.max(1, trimWpx * (piece.kind === 'signature' ? 0.62 : 0.84));
    var neededWpx = fullName.length * minNamePx * 0.56;
    if (neededWpx > availWpx + 0.5) {
      nameFitsOneLine = false;
      refused = true;
      refusalReason = 'Name "' + fullName + '" cannot fit on one line inside the ' + piece.w + ' × ' + piece.h + ' ' + piece.unit + ' trim at the ' + minNamePx + ' px minimum size. Shorten the name or choose a larger piece.';
      out.error = refusalReason;
    }
  }
  _lastRefusal = refusalReason;
  out.refused = refused;
  out.refusalReason = refusalReason;
  out.stationeryMetricsJson = JSON.stringify({
    pieceId: pieceId,
    pieceKind: piece.kind,
    trimW: piece.w,
    trimH: piece.h,
    trimUnit: piece.unit,
    trimWidthPx: Math.round(trimWpx * 100) / 100,
    trimHeightPx: Math.round(trimHpx * 100) / 100,
    nameFitsOneLine: nameFitsOneLine,
    refused: refused,
    refusalReason: refusalReason,
  });
  return out;
}

async function compute(args) {

  var result;
  try {
    result = await _build(args);
  } catch (err) {
    result = await _build({}).catch(function () { return {}; });
    result.error = 'Could not lay this piece out. Check the inputs and try again.';
  }
  return result;
}

function _args(model) {
  return Object.fromEntries(model.map(function (i) { return [i.id, i.value]; }));
}

function onInit({ model }) {
  return surfaceRender(model);
}

function onInput({ model }) {
  return surfaceRender(model);
}

function beforeExport() {
  if (_lastRefusal) throw new Error(_lastRefusal);
}

async function surfaceRender(model) {
  var values = _args(model);
  var piece = PIECES[values.piece] || PIECES[DEFAULT_PIECE];
  var palette = await toolSurface(Object.assign({}, values, { ground: values.ground === "piece" ? (piece.face === "back" ? "lead" : "tint") : values.ground }), { ink: "color" }, model);
  values = Object.assign({}, values, {
    background: palette.surfacePaper,
    color: palette.surfaceInk,
    _surfacePaper: palette.surfacePaper,
    _surfaceInk: palette.surfaceInk,
    _surfaceAccent: palette.surfaceAccent,
    _surfaceOnAccent: palette.surfaceOnAccent,
  });
  var result = await compute(values);
  var notices = Object.assign({}, palette.inputNotices || {});
  if (result.refused && result.refusalReason) {
    notices.lastname = { tone: 'error', text: result.refusalReason };
  }
  if (palette.surfaceAccentText) {
    Object.assign(result, { inkColor: palette.surfaceInk, paperColor: palette.surfaceGround, accentColor: palette.surfaceAccent, mutedColor: palette.surfaceMuted, ruleColor: palette.surfaceEdge });
  }
  return Object.assign(result, palette, { inputNotices: notices });
}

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
