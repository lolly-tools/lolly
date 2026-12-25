// Prompt to Image - lay text out so all of it fits inside one small image.
//
// Two halves compute the layout, and they have to agree:
//
//   here      - splits the text into paragraphs and ESTIMATES a font size from
//               monospace geometry. Pure arithmetic, no DOM, so the CLI and any
//               headless shell still render something correct-ish.
//   template  - refines that estimate by binary-searching against real layout,
//               which is the only way to account for wrap raggedness.
//
// The estimate is the initial paint (and the final word where there is no layout
// engine), so keep GEO in sync with styles.css - the template reads the padding
// and line-height back off the DOM, but ADVANCE/PACK only exist here.
//
// EVERY number here is in EXPORT pixels - the page the user asked for. The stage
// previews a page larger than the tool's native 1024 shrunk-to-fit and scales it
// back up at capture, so the template converts to DOM px before it measures.

var GEO = {
  // Advance width of one monospace glyph as a fraction of font-size. SUSE Mono
  // sits at ~0.6; a proportional sans averages slightly narrower (~0.52).
  ADVANCE_MONO: 0.6,
  ADVANCE_SANS: 0.52,
  // How much of the theoretical grid real text actually occupies once ragged
  // line ends and short paragraph tails are counted. Tuned by eye; the template's
  // binary search corrects it either way.
  PACK: 0.82,
  // Legibility floor. Below this a vision model stops reading reliably, so we
  // clamp rather than shrink further and report the overflow instead. An absolute
  // figure, not a proportional one - it's about the pixels that reach the model.
  MIN: 6,
  MAX: 44
};

var VALID_STYLES = ['clean', 'paper', 'terminal', 'editorial', 'high-contrast'];

// Fallbacks for every geometry input, used when a headless caller omits them.
// W/H must match render.width/height in tool.json; the rest must match the input
// defaults, which are what the sidebar actually shows.
var DEF = { W: 1024, H: 1024, PAD: 32, LINE: 1.35, PARA: 1 };

// Anthropic's documented approximation for how many tokens an image costs a
// Claude vision model. Other providers tile differently, so this is a guide to
// the order of magnitude, not a universal price - the readout says so.
var PX_PER_IMAGE_TOKEN = 750;
// The usual rough figure for English prose. Code and non-Latin scripts run denser.
var CHARS_PER_TEXT_TOKEN = 4;

function paragraphsOf(text) {
  var paras = String(text || '')
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n+/)
    .map(function (p) { return p.replace(/\s+$/, ''); })
    .filter(function (p) { return p.length > 0; });
  return paras;
}

function num(v, fallback) {
  var n = Number(v);
  return isFinite(n) ? n : fallback;
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

// Largest font size at which `chars` glyphs still fit the inner box, from the
// character grid: capacity = (innerW / (advance*fs)) * (innerH / (LINE*fs)) * PACK.
// Solving for fs gives the sqrt below.
function estimateFontSize(chars, innerW, innerH, line, advance) {
  if (chars <= 0) return GEO.MAX;
  var fs = Math.sqrt((Math.max(1, innerW) * Math.max(1, innerH) * GEO.PACK) / (advance * line * chars));
  return clamp(fs, GEO.MIN, GEO.MAX);
}

function normalizeHex(value, fallback) {
  if (value && typeof value === 'object' && Array.isArray(value.components)) {
    var space = value.colorSpace || 'srgb';
    if (space === 'srgb' && value.components.length === 3 && value.components.every(Number.isFinite)) {
      return '#' + value.components.map(function (n) {
        return Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, '0');
      }).join('');
    }
  }
  var match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value || '').trim());
  if (!match) return fallback;
  var hex = match[1].toLowerCase();
  if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  return '#' + hex;
}

function mixHex(a, b, t) {
  if (host && host.color && typeof host.color.mix === 'function') {
    try { return normalizeHex(host.color.mix(a, b, t), a); } catch (_) { /* Fallback below. */ }
  }
  return '#' + [1, 3, 5].map(function (at) {
    var first = parseInt(a.slice(at, at + 2), 16);
    var last = parseInt(b.slice(at, at + 2), 16);
    return Math.round(first + (last - first) * t).toString(16).padStart(2, '0');
  }).join('');
}

function luminance(hex) {
  var channels = [1, 3, 5].map(function (at) {
    var c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(a, b) {
  var la = luminance(a);
  var lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function readableInk(preferred, ground, fallbacks) {
  if (contrastRatio(preferred, ground) >= 7) return preferred;
  var best = preferred;
  var bestRatio = contrastRatio(preferred, ground);
  for (var i = 0; i < fallbacks.length; i++) {
    var ratio = contrastRatio(fallbacks[i], ground);
    if (ratio > bestRatio) { best = fallbacks[i]; bestRatio = ratio; }
  }
  return best;
}

async function readSemanticToken(path, fallback) {
  try {
    if (host && host.tokens && typeof host.tokens.resolve === 'function') {
      return normalizeHex(await host.tokens.resolve('{' + path + '}'), fallback);
    }
    if (host && host.tokens && typeof host.tokens.get === 'function') {
      var set = await host.tokens.get();
      if (set && typeof set.resolve === 'function') {
        return normalizeHex(set.resolve('{' + path + '}'), fallback);
      }
    }
  } catch (_) { /* Keep fallback when no token provider is mounted. */ }
  return fallback;
}

async function resolvePalette(cardStyle) {
  if (cardStyle === 'high-contrast') {
    return {
      bgColor: '#ffffff',
      fgColor: '#000000',
      mutedColor: '#000000',
      ruleColor: '#000000',
      borderColor: '#000000',
      accentColor: '#000000',
      surfaceAltColor: '#000000'
    };
  }
  var surface = await readSemanticToken('color.semantic.surface', '#f6f7f9');
  var text = await readSemanticToken('color.semantic.text', '#17232b');
  var primary = await readSemanticToken('color.semantic.primary', '#2563eb');
  var muted = await readSemanticToken('color.semantic.muted', mixHex(text, surface, 0.42));
  var edge = await readSemanticToken('color.semantic.edge', mixHex(surface, text, 0.22));
  var darkSurface = luminance(surface) < 0.25;

  if (cardStyle === 'clean') {
    var cleanInk = readableInk(text, surface, ['#000000', '#ffffff']);
    return {
      bgColor: surface,
      fgColor: cleanInk,
      mutedColor: readableInk(muted, surface, [cleanInk]),
      ruleColor: edge,
      borderColor: 'transparent',
      accentColor: readableInk(primary, surface, [cleanInk]),
      surfaceAltColor: surface
    };
  }

  if (cardStyle === 'paper') {
    var warmBase = darkSurface ? mixHex(surface, '#2a241d', 0.35) : mixHex(surface, '#f5efe2', 0.52);
    var paperInk = readableInk(text, warmBase, ['#1d1a16', '#f4efe6', '#000000', '#ffffff']);
    return {
      bgColor: warmBase,
      fgColor: paperInk,
      mutedColor: readableInk(muted, warmBase, [mixHex(paperInk, warmBase, 0.34), paperInk]),
      ruleColor: mixHex(warmBase, paperInk, 0.18),
      borderColor: mixHex(warmBase, paperInk, 0.24),
      accentColor: readableInk(primary, warmBase, [paperInk]),
      surfaceAltColor: mixHex(warmBase, paperInk, 0.045)
    };
  }

  if (cardStyle === 'terminal') {
    var termBg = darkSurface ? mixHex(surface, '#0d1117', 0.45) : mixHex(text, '#0b0f14', 0.65);
    var termFg = readableInk(surface, termBg, ['#eef2f6', '#ffffff', '#111111']);
    var termBar = mixHex(termBg, termFg, 0.08);
    return {
      bgColor: termBg,
      fgColor: termFg,
      mutedColor: readableInk(mixHex(termFg, termBg, 0.3), termBg, [termFg]),
      ruleColor: mixHex(termBg, termFg, 0.2),
      borderColor: mixHex(termBg, termFg, 0.28),
      accentColor: contrastRatio(primary, termBg) >= 3.2 ? primary : mixHex(primary, termFg, 0.55),
      surfaceAltColor: termBar
    };
  }

  // editorial
  var edInk = readableInk(text, surface, ['#111111', '#f5f5f5', '#000000', '#ffffff']);
  return {
    bgColor: surface,
    fgColor: edInk,
    mutedColor: readableInk(muted, surface, [mixHex(edInk, surface, 0.35), edInk]),
    ruleColor: mixHex(surface, edInk, 0.26),
    borderColor: edInk,
    accentColor: readableInk(primary, surface, [edInk]),
    surfaceAltColor: mixHex(surface, edInk, 0.04)
  };
}

function group(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// The trade the whole tool exists to make. An image is a FLAT price - w×h÷750,
// whatever it holds - so the same page that saves a fortune on a long prompt is a
// waste on a short one. Break-even at 1024² is ~5,600 characters. The user is the
// only one who can resolve that, so state it plainly rather than pick for them.
function verdictOf(textTokens, imageTokens) {
  if (textTokens <= 0 || imageTokens <= 0) return null;
  var hi = Math.max(textTokens, imageTokens);
  var lo = Math.min(textTokens, imageTokens);
  var factor = Math.round((hi / lo) * 10) / 10;
  var delta = group(Math.abs(textTokens - imageTokens));
  // A ratio that rounds to 1.0 is a tie in all but name - claiming "wins by 1×"
  // asserts a winner and denies there is one in the same breath. Report the
  // dead-heat instead, across the whole break-even neighbourhood (~5,330–5,880
  // chars at 1024²), not just the exact-equal point.
  if (factor <= 1) return { even: true, factor: factor, delta: delta };
  return { cheaper: imageTokens < textTokens, factor: factor, delta: delta };
}

async function compute(inputs) {
  var text = String(inputs.text == null ? '' : inputs.text);
  var paras = paragraphsOf(text);
  var chars = text.trim().length;
  var cardStyle = VALID_STYLES.indexOf(inputs.cardStyle) >= 0 ? inputs.cardStyle : 'clean';
  var fontFamily = inputs.fontFamily === 'sans' ? 'sans' : 'mono';
  var cardTitle = String(inputs.cardTitle == null ? '' : inputs.cardTitle).trim();
  var isTerminal = cardStyle === 'terminal';
  var hasHeader = isTerminal || cardTitle.length > 0;
  var palette = await resolvePalette(cardStyle);

  // The export bar owns width/height (they're `group: "export"`, so they have no
  // sidebar control) and syncs them here in px on every size change - which is
  // what makes the readout below track the page as it's dragged taller.
  //
  // Use the value VERBATIM - do NOT clamp it to some inner ceiling. The token
  // readout is the whole point of the tool, and it has to describe the page that
  // is actually EXPORTED. If a hook ceiling (say 8192) were below the export bar's
  // range (1..100000), then dragging past it would leave the hook costing a
  // smaller page than the one rendered, and the verdict could flip to the wrong
  // answer in green. The only floor is sanity: a page is at least 1px. Absurd
  // sizes just yield an honest, absurd token count - which is the correct signal.
  // (The manifest deliberately leaves width/height min/max UNSET for the same
  // reason: an input clamp narrower than the export bar would reintroduce exactly
  // this divergence via updateInput's constrain().)
  var W = Math.max(1, Math.round(num(inputs.width, DEF.W)));
  var H = Math.max(1, Math.round(num(inputs.height, DEF.H)));
  var line = clamp(num(inputs.lineHeight, DEF.LINE), 0.9, 2);
  var para = clamp(num(inputs.paraGap, DEF.PARA), 0, 2);
  // A margin can't be allowed to eat the page: leave at least a 32px strip of
  // text however the two are dragged against each other (a 256px page with a
  // 128px margin would otherwise leave an inner box of zero and divide by it).
  var pad = Math.round(clamp(num(inputs.padding, DEF.PAD), 0, Math.max(0, Math.min(W, H) / 2 - 16)));

  var frameInset = cardStyle === 'paper' || cardStyle === 'editorial' ? 20 : cardStyle === 'high-contrast' ? 12 : 0;
  var headerReserve = hasHeader ? (isTerminal ? 44 : 38) : 0;
  var innerW = Math.max(32, W - (pad + frameInset) * 2);
  var innerH = Math.max(32, H - (pad + frameInset) * 2 - headerReserve);
  var advance = fontFamily === 'sans' ? GEO.ADVANCE_SANS : GEO.ADVANCE_MONO;

  var textTokens = Math.ceil(chars / CHARS_PER_TEXT_TOKEN);
  var imageTokens = Math.ceil((W * H) / PX_PER_IMAGE_TOKEN);

  return Object.assign({
    paras: paras,
    isEmpty: paras.length === 0,
    cardStyle: cardStyle,
    fontFamily: fontFamily,
    cardTitle: cardTitle,
    isTerminal: isTerminal,
    hasHeader: hasHeader,
    // "auto" is resolved in the template, where columns can actually be measured.
    columns: inputs.columns || 'auto',
    // column-count needs a concrete number for the first paint; auto starts at 1
    // and the template overwrites it a frame later.
    initialColumns: inputs.columns === 'auto' || !inputs.columns ? 1 : Number(inputs.columns),
    wrap: inputs.keepLines === false ? 'normal' : 'pre-wrap',
    // Geometry, echoed back for the template + CSS. Named so none of them collide
    // with an input id - a returned key that matches one would write itself back
    // into that control on every keystroke.
    pageW: W,
    pageH: H,
    pad: pad,
    line: line,
    para: para,
    minSize: GEO.MIN,
    maxSize: GEO.MAX,
    fontSize: Math.round(estimateFontSize(chars, innerW, innerH, line, advance) * 10) / 10,
    dims: W + '×' + H,
    chars: group(chars),
    textTokens: group(textTokens),
    imageTokens: group(imageTokens),
    verdict: verdictOf(textTokens, imageTokens)
  }, palette);
}

function inputsOf(model) {
  var out = {};
  for (var i = 0; i < model.length; i++) out[model[i].id] = model[i].value;
  return out;
}

function onInit(ctx) {
  return compute(inputsOf(ctx.model));
}

function onInput(ctx) {
  return compute(inputsOf(ctx.model));
}
