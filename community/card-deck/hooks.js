// SPDX-License-Identifier: MPL-2.0
/* global host */
/**
 * Card Deck (community/card-deck) - hooks.
 *
 * Builds a complete 54-card playing deck (52 standard cards + 2 Jokers) plus a
 * custom card back, informed by the active design system's colour tokens,
 * colourways, typography, logos, catalog icons and emoji packs.
 *
 * Runs identically in-realm, inside a strict Worker (`isolate: true`), and in
 * the headless CLI. Every colour returned here comes directly from resolved
 * design-system tokens so strict brand grounds stay pure; tints and hairlines
 * are mixed in CSS via `color-mix` and opacity.
 */

var SUITS = [
  { id: 'spades', sym: '\u2660', code: 'S', label: 'Spades', order: 0, pair: 'dark' },
  { id: 'hearts', sym: '\u2665', code: 'H', label: 'Hearts', order: 1, pair: 'warm' },
  { id: 'clubs', sym: '\u2663', code: 'C', label: 'Clubs', order: 2, pair: 'dark' },
  { id: 'diamonds', sym: '\u2666', code: 'D', label: 'Diamonds', order: 3, pair: 'warm' },
];

var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// Standard playing-card pip coordinates in [x%, y%, flipped(0|1)] inside the inner pip box.
var PIP_LAYOUTS = {
  '2': [[50, 18, 0], [50, 82, 1]],
  '3': [[50, 16, 0], [50, 50, 0], [50, 84, 1]],
  '4': [[28, 18, 0], [72, 18, 0], [28, 82, 1], [72, 82, 1]],
  '5': [[28, 18, 0], [72, 18, 0], [50, 50, 0], [28, 82, 1], [72, 82, 1]],
  '6': [[28, 17, 0], [72, 17, 0], [28, 50, 0], [72, 50, 0], [28, 83, 1], [72, 83, 1]],
  '7': [[28, 16, 0], [72, 16, 0], [50, 33, 0], [28, 50, 0], [72, 50, 0], [28, 84, 1], [72, 84, 1]],
  '8': [[28, 16, 0], [72, 16, 0], [50, 33, 0], [28, 50, 0], [72, 50, 0], [50, 67, 1], [28, 84, 1], [72, 84, 1]],
  '9': [[28, 15, 0], [72, 15, 0], [28, 38, 0], [72, 38, 0], [50, 50, 0], [28, 62, 1], [72, 62, 1], [28, 85, 1], [72, 85, 1]],
  '10': [[28, 15, 0], [72, 15, 0], [50, 27, 0], [28, 39, 0], [72, 39, 0], [28, 61, 1], [72, 61, 1], [50, 73, 1], [28, 85, 1], [72, 85, 1]],
};

// Single-codepoint emoji sets (no ZWJ sequences) for crisp rendering across all 7 Lolly emoji packs.
var EMOJI_SETS = {
  classic: {
    suits: { spades: '\u2660', hearts: '\u2665', diamonds: '\u2666', clubs: '\u2663' },
    courts: { A: '\uD83D\uDC8E', K: '\uD83D\uDC51', Q: '\uD83C\uDF39', J: '\uD83D\uDEE1', JOKER1: '\uD83C\uDCCF', JOKER2: '\uD83C\uDFAD' },
  },
  botanical: {
    suits: { spades: '\uD83C\uDF3F', hearts: '\uD83C\uDF3A', diamonds: '\uD83C\uDF3B', clubs: '\uD83C\uDF40' },
    courts: { A: '\uD83C\uDF33', K: '\uD83E\uDD81', Q: '\uD83E\uDD8B', J: '\uD83D\uDC1D', JOKER1: '\uD83C\uDF44', JOKER2: '\uD83E\uDEB7' },
  },
  cosmic: {
    suits: { spades: '\uD83C\uDF19', hearts: '\u2728', diamonds: '\uD83D\uDD2E', clubs: '\u2604' },
    courts: { A: '\uD83C\uDF1F', K: '\uD83E\uDE90', Q: '\u2600', J: '\uD83D\uDE80', JOKER1: '\uD83D\uDC7E', JOKER2: '\uD83C\uDF00' },
  },
  party: {
    suits: { spades: '\uD83C\uDF6D', hearts: '\uD83C\uDF53', diamonds: '\uD83C\uDF4B', clubs: '\uD83C\uDF69' },
    courts: { A: '\uD83C\uDF82', K: '\uD83C\uDFC6', Q: '\uD83C\uDF80', J: '\uD83C\uDFB2', JOKER1: '\uD83C\uDFAA', JOKER2: '\uD83C\uDF89' },
  },
  craft: {
    suits: { spades: '\u2712', hearts: '\uD83C\uDFA8', diamonds: '\uD83D\uDCD0', clubs: '\u2699' },
    courts: { A: '\uD83D\uDCA1', K: '\uD83C\uDFDB', Q: '\uD83C\uDFBB', J: '\uD83E\uDDED', JOKER1: '\uD83C\uDFB4', JOKER2: '\uD83C\uDFAF' },
  },
};

var LAYOUTS = {
  'uncut-sheet': { w: 615, h: 585, unit: 'mm', cols: 9, rows: 6, kind: 'grid', padX: 20, padY: 22, gapX: 2.5, gapY: 2.5 },
  'court-showcase': { w: 297, h: 210, unit: 'mm', cols: 4, rows: 2, kind: 'grid', padX: 16, padY: 14, gapX: 5, gapY: 6 },
  'print-9up': { w: 210, h: 297, unit: 'mm', cols: 3, rows: 3, kind: '9up', padX: 9.75, padY: 15.15, gapX: 0, gapY: 0, cardW: 63.5, cardH: 88.9 },
  'single-card': { w: 63.5, h: 88.9, unit: 'mm', cols: 1, rows: 1, kind: 'single' },
  'single-tarot': { w: 70, h: 120, unit: 'mm', cols: 1, rows: 1, kind: 'single' },
  'table-spread': { w: 1600, h: 1000, unit: 'px', cols: 5, rows: 3, kind: 'spread' },
};

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clamp(n, lo, hi, dflt) {
  var v = typeof n === 'number' ? n : parseFloat(n);
  if (!Number.isFinite(v)) return dflt;
  return Math.min(hi, Math.max(lo, v));
}

function round3(n) {
  return Math.round(n * 1000) / 1000;
}

function toHex(value, fallback) {
  if (value && typeof value === 'object' && Array.isArray(value.components)) {
    var space = value.colorSpace || 'srgb';
    if (space === 'srgb' && value.components.length === 3 && value.components.every(Number.isFinite)) {
      value = '#' + value.components.map(function (n) {
        return Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, '0');
      }).join('');
    }
  }
  if (host.color && typeof host.color.mix === 'function' && value) {
    try {
      var norm = host.color.mix(String(value), String(value), 0);
      if (norm && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(norm)) return norm.slice(0, 7).toLowerCase();
    } catch (_) { /* Fall back to regex parse. */ }
  }
  var m = /^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(value || '').trim());
  if (!m) return fallback;
  var h = m[1].toLowerCase();
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return '#' + h.slice(0, 6);
}

function luminance(hex) {
  var ch = [1, 3, 5].map(function (at) {
    var c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return ch[0] * 0.2126 + ch[1] * 0.7152 + ch[2] * 0.0722;
}

function contrast(a, b) {
  var la = luminance(a);
  var lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function bestInk(bg, candidates) {
  var best = candidates[0];
  var bestRatio = -1;
  for (var i = 0; i < candidates.length; i++) {
    var c = candidates[i];
    if (!c) continue;
    var r = contrast(c, bg);
    if (r > bestRatio) {
      bestRatio = r;
      best = c;
    }
  }
  return best;
}

async function readToken(path) {
  try {
    if (host.tokens && typeof host.tokens.resolve === 'function') {
      return await host.tokens.resolve('{' + path + '}');
    }
    if (host.tokens && typeof host.tokens.get === 'function') {
      var set = await host.tokens.get();
      if (set && typeof set.resolve === 'function') return set.resolve('{' + path + '}');
    }
  } catch (_) { /* Optional token slot. */ }
  return null;
}

async function resolveBrandPalette(inputs) {
  var raw = await Promise.all([
    readToken('color.semantic.primary'),
    readToken('color.semantic.on-primary'),
    readToken('color.semantic.secondary'),
    readToken('color.semantic.surface'),
    readToken('color.semantic.text'),
    readToken('color.semantic.muted'),
    readToken('color.semantic.edge'),
  ]);
  var dfltSurface = toHex(raw[3], '#f6f7f9');
  var dfltText = toHex(raw[4], '#17232b');
  var dfltPrimary = toHex(raw[0], dfltText);
  var dfltOnPrimary = toHex(raw[1], dfltSurface);
  var dfltSecondary = toHex(raw[2], dfltPrimary);
  var dfltMuted = toHex(raw[5], dfltText);
  var dfltEdge = toHex(raw[6], dfltText);

  var accent = toHex(inputs.accent, dfltPrimary);
  var paper = toHex(inputs.background, dfltSurface);
  var ink = toHex(inputs.color, dfltText);

  // Gather extra design-system swatches from colourways or chart tokens without inventing non-token colours.
  var swatches = [];
  function pushSwatch(hex) {
    var h = toHex(hex, '');
    if (h && swatches.indexOf(h) === -1) swatches.push(h);
  }
  pushSwatch(accent);
  pushSwatch(dfltSecondary);
  pushSwatch(ink);
  pushSwatch(paper);
  pushSwatch(dfltOnPrimary);

  try {
    if (host.tokens && typeof host.tokens.family === 'function') {
      var fam = await host.tokens.family('color.semantic.primary');
      if (Array.isArray(fam)) {
        for (var fi = 0; fi < fam.length && swatches.length < 10; fi++) {
          if (fam[fi] && fam[fi].value) pushSwatch(fam[fi].value);
        }
      }
    }
  } catch (_) { /* Optional family API. */ }

  try {
    for (var ci = 1; ci <= 6 && swatches.length < 10; ci++) {
      var ch = await readToken('color.chart.' + ci);
      if (ch) pushSwatch(ch);
    }
  } catch (_) { /* Optional chart slots. */ }

  var candidates = [ink, paper, dfltOnPrimary, dfltText, dfltSurface];
  var ground = String(inputs.ground || 'tint');
  var sheetBg = ground === 'lead' ? accent : ground === 'ink' ? ink : paper;
  var sheetInk = bestInk(sheetBg, candidates);

  var inverted = inputs.suitPalette === 'inverted';
  var cardFace = inverted ? ink : paper;
  var cardInk = bestInk(cardFace, candidates);
  var warmSuit = contrast(accent, cardFace) >= 2.6 ? accent : (contrast(dfltSecondary, cardFace) >= 2.6 ? dfltSecondary : cardInk);

  // Pick 4 distinct readable suit colours from the design system's own swatches.
  var readableSwatches = swatches.filter(function (s) { return s !== cardFace && contrast(s, cardFace) >= 2.4; });
  if (!readableSwatches.length) readableSwatches = [cardInk];

  var suitS = cardInk;
  var suitH = warmSuit;
  var suitD = warmSuit;
  var suitC = cardInk;

  if (inputs.suitPalette === 'monochrome') {
    suitS = cardInk;
    suitH = cardInk;
    suitD = cardInk;
    suitC = cardInk;
  } else if (inputs.suitPalette === 'four-colour') {
    suitS = cardInk;
    suitH = warmSuit;
    var third = dfltSecondary !== cardFace && contrast(dfltSecondary, cardFace) >= 2.4 && dfltSecondary !== suitH
      ? dfltSecondary
      : (readableSwatches[2] || warmSuit);
    var fourth = readableSwatches.find(function (c) { return c !== suitS && c !== suitH && c !== third; }) || third;
    suitD = third;
    suitC = fourth;
  }

  var backGround = contrast(accent, paper) >= 1.5 ? accent : ink;
  var backInk = bestInk(backGround, candidates);
  var backSecond = dfltSecondary !== backGround && contrast(dfltSecondary, backGround) >= 1.8 ? dfltSecondary : backInk;

  return {
    sheetBg: sheetBg,
    sheetInk: sheetInk,
    isTintGround: ground === 'tint',
    cardFace: cardFace,
    cardInk: cardInk,
    accent: accent,
    secondary: dfltSecondary,
    muted: dfltMuted,
    edge: dfltEdge,
    suitS: suitS,
    suitH: suitH,
    suitD: suitD,
    suitC: suitC,
    backGround: backGround,
    backInk: backInk,
    backSecond: backSecond,
    barSwatches: swatches.slice(0, 6),
  };
}

async function resolveLogoPair(wantLogo, darkFace, darkBack) {
  if (!wantLogo || !host.tokens || !host.tokens.resolve || !host.assets || !host.assets.get) {
    return { faceLogo: '', backLogo: '' };
  }
  async function pick(dark) {
    var suffix = dark ? '-reverse' : '';
    var slots = [
      'vertical-primary' + suffix,
      'horizontal-primary' + suffix,
      'vertical-mono' + suffix,
      'horizontal-mono' + suffix,
      'primary',
    ];
    for (var i = 0; i < slots.length; i++) {
      try {
        var id = await host.tokens.resolve('{asset.logo.' + slots[i] + '}');
        if (typeof id !== 'string' || !id.trim() || id.indexOf('{') !== -1) continue;
        var asset = await host.assets.get(id);
        if (asset && typeof asset.url === 'string' && asset.url) return asset.url;
      } catch (_) { /* Quietly try next slot so headless census logs zero warnings. */ }
    }
    return '';
  }
  var pair = await Promise.all([pick(darkFace), pick(darkBack)]);
  return { faceLogo: pair[0], backLogo: pair[1] };
}

async function resolveCatalogIcons(enabled) {
  if (!enabled || !host.assets || typeof host.assets.query !== 'function') return null;
  try {
    var list = await host.assets.query({ type: 'vector', tag: 'icon' });
    if (!Array.isArray(list)) return null;
    list = list.filter(function (a) {
      return a && a.type === 'vector' && typeof a.id === 'string' && a.id.indexOf('/icons/') !== -1;
    });
    if (list.length < 4) return null;
    // Prefer core-tier vector icons first so every URL is immediately served without missing on-demand bundles.
    var core = list.filter(function (a) { return a.tier !== 'on-demand'; });
    var pool = core.length >= 4 ? core : list;

    async function pickIcon(hints, fallbackIdx) {
      var candidate = null;
      for (var h = 0; h < hints.length; h++) {
        var hit = pool.find(function (u) { return u.id.toLowerCase().indexOf(hints[h]) !== -1; });
        if (hit) { candidate = hit; break; }
      }
      if (!candidate) candidate = pool[fallbackIdx % pool.length];
      if (host.assets.get) {
        try {
          var resolved = await host.assets.get(candidate.id);
          if (resolved && typeof resolved.url === 'string' && resolved.url) return resolved.url;
        } catch (_) { /* Fall back to candidate url below. */ }
      }
      return typeof candidate.url === 'string' ? candidate.url : '';
    }

    var resolvedList = await Promise.all([
      pickIcon(['shield', 'lolly', 'pen-tool', 'code', 'cpu'], 0),
      pickIcon(['smile', 'sparkles', 'sun', 'music', 'coffee'], 1),
      pickIcon(['hexagon', 'award', 'shapes', 'gauge', 'layers'], 2),
      pickIcon(['bird', 'blend', 'graduation', 'home', 'globe'], 3),
      pickIcon(['award', 'shield-check', 'building', 'badge-check'], 4),
      pickIcon(['sparkles', 'sun', 'smile', 'bird'], 5),
      pickIcon(['gauge', 'code', 'train', 'megaphone'], 6),
      pickIcon(['lolly', 'sparkles', 'music', 'wind-chimes'], 7),
    ]);
    if (resolvedList.some(function (u) { return !u; })) return null;
    return {
      spades: resolvedList[0],
      hearts: resolvedList[1],
      diamonds: resolvedList[2],
      clubs: resolvedList[3],
      K: resolvedList[4],
      Q: resolvedList[5],
      J: resolvedList[6],
      JOKER: resolvedList[7],
    };
  } catch (_) {
    return null;
  }
}

// Vector suit path in a 24x24 viewBox, shaped subtly by theme genre.
function suitSvgPath(suitId, theme) {
  if (theme === 'arcade') {
    if (suitId === 'spades') return 'M11 3h2v3h3v3h3v5h-3v2h-2v2h3v3H7v-3h3v-2H8v-2H5V9h3V6h3V3z';
    if (suitId === 'hearts') return 'M5 5h5v2h4V5h5v3h2v5h-3v3h-3v3h-2v2h-2v-2H9v-3H6v-3H3V8h2V5z';
    if (suitId === 'diamonds') return 'M11 3h2v3h3v3h3v2h2v2h-2v2h-3v3h-3v3h-2v-3H8v-3H5v-2H3v-2h2V9h3V6h3V3z';
    return 'M9 3h6v5h5v6h-5v2h2v5H7v-5h2v-2H4V8h5V3z';
  }
  if (theme === 'bauhaus' || theme === 'cyber') {
    if (suitId === 'spades') return 'M12 2.5L20.5 13.5C20.5 16.8 17.8 18.5 15 17.6L16.8 21.5H7.2L9 17.6C6.2 18.5 3.5 16.8 3.5 13.5Z';
    if (suitId === 'hearts') return 'M12 21.2L3.6 12.6C1.8 9.8 3.2 5.4 7.1 5.4C9.5 5.4 11.1 6.9 12 8.6C12.9 6.9 14.5 5.4 16.9 5.4C20.8 5.4 22.2 9.8 20.4 12.6Z';
    if (suitId === 'diamonds') return 'M12 2.2L20.8 12L12 21.8L3.2 12Z';
    return 'M12 3.2A4.3 4.3 0 1 1 8.4 9.8A4.3 4.3 0 1 1 9.8 16.8L11.2 16.8L12.6 21.5H11.4L12.8 21.5H8.5L10.3 16.8A4.3 4.3 0 1 1 15.6 9.8A4.3 4.3 0 0 1 12 3.2Z';
  }
  if (suitId === 'spades') {
    return 'M12 2.4C16.6 7.8 20.2 11.1 20.2 14.6C20.2 17.4 18 19.3 15.5 19.3C14.1 19.3 13 18.6 12.4 17.6L14.2 21.6H9.8L11.6 17.6C11 18.6 9.9 19.3 8.5 19.3C6 19.3 3.8 17.4 3.8 14.6C3.8 11.1 7.4 7.8 12 2.4Z';
  }
  if (suitId === 'hearts') {
    return 'M12 21.3C7.1 17.1 3.4 13.7 3.4 9.5C3.4 6.4 5.8 4.2 8.6 4.2C10.3 4.2 11.4 5.1 12 6.4C12.6 5.1 13.7 4.2 15.4 4.2C18.2 4.2 20.6 6.4 20.6 9.5C20.6 13.7 16.9 17.1 12 21.3Z';
  }
  if (suitId === 'diamonds') {
    return 'M12 2.3C14.6 6.5 17.4 9.5 20.6 12C17.4 14.5 14.6 17.5 12 21.7C9.4 17.5 6.6 14.5 3.4 12C6.6 9.5 9.4 6.5 12 2.3Z';
  }
  return 'M12 3.2C14.4 3.2 16.3 5.1 16.3 7.5C16.3 8.8 15.7 9.9 14.8 10.6C15.5 10.3 16.3 10.1 17.1 10.1C19.5 10.1 21.4 12 21.4 14.4C21.4 16.8 19.5 18.7 17.1 18.7C15.4 18.7 14 17.7 13.3 16.3L14.7 21.6H9.3L10.7 16.3C10 17.7 8.6 18.7 6.9 18.7C4.5 18.7 2.6 16.8 2.6 14.4C2.6 12 4.5 10.1 6.9 10.1C7.7 10.1 8.5 10.3 9.2 10.6C8.3 9.9 7.7 8.8 7.7 7.5C7.7 5.1 9.6 3.2 12 3.2Z';
}

function suitTokenMarkup(suitId, cfg, cls) {
  if (cfg.artMode === 'emoji') {
    var em = (EMOJI_SETS[cfg.emojiTheme] || EMOJI_SETS.classic).suits[suitId];
    return '<span class="cd-em ' + cls + '">' + em + '</span>';
  }
  if (cfg.artMode === 'brand-icons' && cfg.catalogIcons && cfg.catalogIcons[suitId]) {
    return '<img class="cd-icon-img ' + cls + '" src="' + esc(cfg.catalogIcons[suitId]) + '" alt="">';
  }
  return '<svg class="cd-suit-svg ' + cls + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + suitSvgPath(suitId, cfg.theme) + '"/></svg>';
}

// Double-headed symmetric court figure SVG in a 100 x 140 viewBox.
function renderCourtIllustration(rank, suitId, cfg) {
  var p = suitSvgPath(suitId, cfg.theme);
  var theme = cfg.theme;

  if (theme === 'bauhaus') {
    var geo = rank === 'K'
      ? '<rect x="20" y="16" width="60" height="44" rx="4" fill="currentColor" opacity="0.16"/><polygon points="22,38 36,18 50,34 64,18 78,38" fill="var(--cd-accent)"/><circle cx="50" cy="48" r="13" fill="currentColor"/><rect x="30" y="62" width="40" height="16" fill="var(--cd-second)"/>'
      : rank === 'Q'
        ? '<circle cx="50" cy="38" r="24" fill="var(--cd-accent)" opacity="0.2"/><polygon points="30,32 50,14 70,32" fill="var(--cd-accent)"/><circle cx="50" cy="46" r="12" fill="currentColor"/><path d="M26 68 A24 20 0 0 1 74 68 Z" fill="currentColor" opacity="0.82"/>'
        : '<polygon points="18,66 50,14 82,66" fill="currentColor" opacity="0.14"/><rect x="36" y="20" width="28" height="12" rx="6" fill="var(--cd-accent)"/><circle cx="50" cy="44" r="11" fill="currentColor"/><rect x="28" y="58" width="44" height="12" fill="currentColor"/>';
    return '<svg class="cd-court-svg" viewBox="0 0 100 140" aria-hidden="true">' +
      '<g>' + geo + '<g transform="translate(68 18) scale(0.75)"><path fill="currentColor" d="' + p + '"/></g></g>' +
      '<g transform="rotate(180 50 70)">' + geo + '<g transform="translate(68 18) scale(0.75)"><path fill="currentColor" d="' + p + '"/></g></g>' +
      '<line x1="12" y1="70" x2="88" y2="70" stroke="currentColor" stroke-width="1.6"/>' +
      '</svg>';
  }

  if (theme === 'arcade') {
    var pxCrown = rank === 'K'
      ? '<path fill="var(--cd-accent)" d="M30 18h6v6h6v-6h16v6h6v-6h6v14H30z"/>'
      : rank === 'Q'
        ? '<path fill="var(--cd-accent)" d="M34 20h8v-4h16v4h8v12H34z"/>'
        : '<path fill="var(--cd-accent)" d="M32 22h36v8H32z"/>';
    var halfPx = pxCrown +
      '<rect x="34" y="32" width="32" height="22" fill="currentColor" opacity="0.18"/>' +
      '<rect x="40" y="38" width="6" height="6" fill="currentColor"/>' +
      '<rect x="54" y="38" width="6" height="6" fill="currentColor"/>' +
      '<rect x="44" y="48" width="12" height="3" fill="currentColor"/>' +
      '<path fill="currentColor" d="M26 54h48v16H26z" opacity="0.85"/>' +
      '<g transform="translate(41 53) scale(0.75)"><path fill="var(--cd-card-face)" d="' + p + '"/></g>';
    return '<svg class="cd-court-svg" viewBox="0 0 100 140" aria-hidden="true">' +
      '<g>' + halfPx + '</g>' +
      '<g transform="rotate(180 50 70)">' + halfPx + '</g>' +
      '<rect x="16" y="69" width="68" height="2" fill="var(--cd-accent)"/>' +
      '</svg>';
  }

  // Classic / Swiss / Art Deco / Botanical / Cyber / Minimal double-headed sovereigns
  var crown = rank === 'K'
    ? '<polygon points="31,29 35,15 43,24 50,12 57,24 65,15 69,29" fill="var(--cd-accent)" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'
    : rank === 'Q'
      ? '<path d="M33 29 L37 16 L45 24 L50 14 L55 24 L63 16 L67 29 Z" fill="var(--cd-accent)" stroke="currentColor" stroke-width="1.2"/><circle cx="50" cy="12.5" r="2.3" fill="currentColor"/>'
      : '<path d="M32 29 C34 18 66 18 68 29 Z" fill="var(--cd-accent)" stroke="currentColor" stroke-width="1.3"/><path d="M62 20 C70 13 77 15 79 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';

  var prop = rank === 'K'
    ? '<line x1="76" y1="22" x2="70" y2="66" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="76" cy="20" r="4" fill="var(--cd-accent)" stroke="currentColor" stroke-width="1.2"/>'
    : rank === 'Q'
      ? '<line x1="75" y1="30" x2="70" y2="66" stroke="currentColor" stroke-width="1.8"/><circle cx="75" cy="27" r="5.2" fill="var(--cd-accent)" opacity="0.88"/><circle cx="75" cy="27" r="2.1" fill="var(--cd-card-face)"/>'
      : '<path d="M24 22 L28 66 M20 30 L29 24 L25 36 Z" fill="var(--cd-accent)" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>';

  var backdrop = theme === 'art-deco'
    ? '<polygon points="50,6 88,38 88,70 12,70 12,38" fill="currentColor" opacity="0.08"/><path d="M16 70 L50 10 L84 70" fill="none" stroke="var(--cd-accent)" stroke-width="1" opacity="0.45"/>'
    : theme === 'botanical'
      ? '<path d="M18 70 C18 26 32 10 50 10 C68 10 82 26 82 70" fill="currentColor" opacity="0.07" stroke="currentColor" stroke-width="1" stroke-opacity="0.3"/>'
      : theme === 'cyber'
        ? '<polygon points="16,18 24,10 76,10 84,18 84,70 16,70" fill="currentColor" opacity="0.08" stroke="var(--cd-accent)" stroke-width="1" stroke-opacity="0.5"/>'
        : '<rect x="15" y="10" width="70" height="60" rx="6" fill="currentColor" opacity="0.07"/>';

  var half = backdrop +
    '<path d="M24 70 C27 52 36 47 50 47 C64 47 73 52 76 70 Z" fill="currentColor"/>' +
    '<polygon points="38,48 50,63 62,48" fill="var(--cd-accent)"/>' +
    '<circle cx="50" cy="36.5" r="10.2" fill="var(--cd-card-face)" stroke="currentColor" stroke-width="1.6"/>' +
    '<circle cx="46.5" cy="35.5" r="1.2" fill="currentColor"/>' +
    '<circle cx="53.5" cy="35.5" r="1.2" fill="currentColor"/>' +
    '<path d="M47 40.5 Q50 42.5 53 40.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>' +
    crown + prop +
    '<g transform="translate(42.8 53) scale(0.6)"><path fill="var(--cd-card-face)" d="' + p + '"/></g>' +
    '<g transform="translate(18 14) scale(0.62)"><path fill="currentColor" d="' + p + '"/></g>';

  return '<svg class="cd-court-svg" viewBox="0 0 100 140" aria-hidden="true">' +
    '<g>' + half + '</g>' +
    '<g transform="rotate(180 50 70)">' + half + '</g>' +
    '<line x1="15" y1="70" x2="85" y2="70" stroke="var(--cd-card-face)" stroke-width="2.4"/>' +
    '<line x1="15" y1="70" x2="85" y2="70" stroke="currentColor" stroke-width="1" opacity="0.6"/>' +
    '</svg>';
}

function renderAceCenter(suitId, cfg) {
  var isLeadAce = suitId === 'spades';
  var customUrl = cfg.customImageUrl || (cfg.artMode === 'brand-mark' ? cfg.faceLogo : '');
  var p = suitSvgPath(suitId, cfg.theme);

  if (customUrl && (isLeadAce || cfg.artMode === 'brand-mark')) {
    return '<div class="cd-ace-wrap cd-ace-wrap--lead">' +
      '<div class="cd-ace-halo">' +
      '<img class="cd-ace-custom" src="' + esc(customUrl) + '" alt="">' +
      '</div>' +
      (isLeadAce && cfg.heading ? '<span class="cd-ace-caption">' + esc(cfg.heading) + '</span>' : '') +
      '</div>';
  }

  if (cfg.artMode === 'emoji') {
    var set = EMOJI_SETS[cfg.emojiTheme] || EMOJI_SETS.classic;
    var glyph = isLeadAce ? set.courts.A : set.suits[suitId];
    return '<div class="cd-ace-wrap"><span class="cd-em cd-em--ace">' + glyph + '</span>' +
      (isLeadAce && cfg.heading ? '<span class="cd-ace-caption">' + esc(cfg.heading) + '</span>' : '') +
      '</div>';
  }

  if (cfg.artMode === 'typographic') {
    return '<div class="cd-ace-wrap cd-ace-wrap--typo">' +
      '<span class="cd-typo-giant">A</span>' +
      suitTokenMarkup(suitId, cfg, 'cd-typo-sub') +
      (isLeadAce && cfg.heading ? '<span class="cd-ace-caption">' + esc(cfg.heading) + '</span>' : '') +
      '</div>';
  }

  if (cfg.artMode === 'brand-icons' && cfg.catalogIcons && cfg.catalogIcons[suitId]) {
    return '<div class="cd-ace-wrap">' +
      '<div class="cd-ace-icon-ring"><img class="cd-icon-img cd-icon-img--ace" src="' + esc(cfg.catalogIcons[suitId]) + '" alt=""></div>' +
      (isLeadAce && cfg.heading ? '<span class="cd-ace-caption">' + esc(cfg.heading) + '</span>' : '') +
      '</div>';
  }

  var ring = isLeadAce
    ? '<circle cx="50" cy="54" r="39" fill="none" stroke="currentColor" stroke-width="1.4" opacity="0.35"/>' +
      '<circle cx="50" cy="54" r="33" fill="none" stroke="var(--cd-accent)" stroke-width="1.2" stroke-dasharray="2.5 2.5" opacity="0.75"/>' +
      '<polygon points="50,8 54,16 46,16" fill="var(--cd-accent)"/>' +
      '<polygon points="50,100 54,92 46,92" fill="var(--cd-accent)"/>'
    : '<circle cx="50" cy="54" r="32" fill="currentColor" opacity="0.08"/>';

  var logoBadge = isLeadAce && cfg.faceLogo
    ? '<image href="' + esc(cfg.faceLogo) + '" x="41" y="46" width="18" height="18" preserveAspectRatio="xMidYMid meet"/>'
    : '';

  return '<div class="cd-ace-wrap">' +
    '<svg class="cd-ace-svg" viewBox="0 0 100 116" aria-hidden="true">' +
    ring +
    '<g transform="translate(17 21) scale(2.75)"><path fill="currentColor" d="' + p + '"/></g>' +
    (logoBadge ? '<circle cx="50" cy="55" r="12" fill="var(--cd-card-face)"/>' + logoBadge : '') +
    '</svg>' +
    (isLeadAce && cfg.heading ? '<span class="cd-ace-caption">' + esc(cfg.heading) + '</span>' : '') +
    '</div>';
}

function renderCourtCenter(rank, suitId, cfg) {
  if (cfg.customImageUrl) {
    return '<div class="cd-court-box"><img class="cd-court-custom" src="' + esc(cfg.customImageUrl) + '" alt=""><span class="cd-court-tag">' + esc(rank) + '</span></div>';
  }
  if (cfg.artMode === 'emoji') {
    var set = EMOJI_SETS[cfg.emojiTheme] || EMOJI_SETS.classic;
    var cEm = set.courts[rank] || set.suits[suitId];
    var sEm = set.suits[suitId];
    return '<div class="cd-court-box cd-court-box--emoji">' +
      '<div class="cd-emoji-half"><span class="cd-em cd-em--royal">' + cEm + '</span><span class="cd-em cd-em--sub">' + sEm + '</span></div>' +
      '<div class="cd-court-divider"></div>' +
      '<div class="cd-emoji-half cd-emoji-half--flip"><span class="cd-em cd-em--royal">' + cEm + '</span><span class="cd-em cd-em--sub">' + sEm + '</span></div>' +
      '</div>';
  }
  if (cfg.artMode === 'typographic') {
    return '<div class="cd-court-box cd-court-box--typo">' +
      '<span class="cd-typo-giant">' + esc(rank) + '</span>' +
      suitTokenMarkup(suitId, cfg, 'cd-typo-sub') +
      '</div>';
  }
  if (cfg.artMode === 'brand-icons' && cfg.catalogIcons) {
    var iconUrl = cfg.catalogIcons[rank] || cfg.catalogIcons[suitId];
    if (iconUrl) {
      return '<div class="cd-court-box cd-court-box--icons">' +
        '<div class="cd-icon-half"><img class="cd-icon-img cd-icon-img--court" src="' + esc(iconUrl) + '" alt=""></div>' +
        '<div class="cd-court-divider"></div>' +
        '<div class="cd-icon-half cd-icon-half--flip"><img class="cd-icon-img cd-icon-img--court" src="' + esc(iconUrl) + '" alt=""></div>' +
        '</div>';
    }
  }
  if (cfg.artMode === 'brand-mark' && cfg.faceLogo) {
    return '<div class="cd-court-box cd-court-box--mark">' +
      '<img class="cd-court-logo" src="' + esc(cfg.faceLogo) + '" alt="">' +
      '<span class="cd-court-rank-pill">' + esc(rank) + '</span>' +
      '</div>';
  }
  return '<div class="cd-court-box">' + renderCourtIllustration(rank, suitId, cfg) + '</div>';
}

function renderJokerFace(isLead, cfg) {
  var toneCls = isLead ? 'cd-suit--hearts' : 'cd-suit--spades';
  var badge = isLead ? 'JOKER' : 'JOKER';
  var center = '';
  if (cfg.artMode === 'emoji') {
    var set = EMOJI_SETS[cfg.emojiTheme] || EMOJI_SETS.classic;
    center = '<span class="cd-em cd-em--ace">' + (isLead ? set.courts.JOKER1 : set.courts.JOKER2) + '</span>';
  } else if (cfg.customImageUrl || (cfg.artMode === 'brand-mark' && cfg.faceLogo)) {
    center = '<img class="cd-ace-custom" src="' + esc(cfg.customImageUrl || cfg.faceLogo) + '" alt="">';
  } else if (cfg.artMode === 'brand-icons' && cfg.catalogIcons && cfg.catalogIcons.JOKER) {
    center = '<img class="cd-icon-img cd-icon-img--ace" src="' + esc(cfg.catalogIcons.JOKER) + '" alt="">';
  } else {
    center = '<svg class="cd-ace-svg" viewBox="0 0 100 116" aria-hidden="true">' +
      '<circle cx="50" cy="58" r="34" fill="currentColor" opacity="0.09"/>' +
      '<path d="M22 56 C20 34 34 26 42 42 C46 24 54 24 58 42 C66 26 80 34 78 56 Z" fill="var(--cd-accent)" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="22" cy="56" r="4" fill="currentColor"/><circle cx="50" cy="24" r="4" fill="currentColor"/><circle cx="78" cy="56" r="4" fill="currentColor"/>' +
      '<polygon points="50,48 56,62 71,62 59,71 63,86 50,77 37,86 41,71 29,62 44,62" fill="currentColor"/>' +
      '</svg>';
  }
  return '<div class="cd-face ' + toneCls + ' cd-face--joker">' +
    '<div class="cd-frame"></div>' +
    '<div class="cd-corner cd-corner--tl cd-corner--joker"><span class="cd-joker-vert">' + badge + '</span></div>' +
    '<div class="cd-corner cd-corner--br cd-corner--joker"><span class="cd-joker-vert">' + badge + '</span></div>' +
    '<div class="cd-center"><div class="cd-ace-wrap">' + center +
    (cfg.heading ? '<span class="cd-ace-caption">' + esc(cfg.heading) + '</span>' : '') +
    '</div></div>' +
    '</div>';
}

function renderCardBack(cfg) {
  var bs = cfg.backStyle;
  var emblem = '';
  if (cfg.backImageUrl) {
    emblem = '<img class="cd-back-logo" src="' + esc(cfg.backImageUrl) + '" alt="">';
  } else if (cfg.faceLogo || cfg.backLogo) {
    // Medallion carries a crisp card-face disk so the primary faceLogo always has full contrast.
    emblem = '<img class="cd-back-logo" src="' + esc(cfg.faceLogo || cfg.backLogo) + '" alt="">';
  } else {
    emblem = '<svg class="cd-back-crest" viewBox="0 0 60 60" aria-hidden="true">' +
      '<polygon points="30,6 54,30 30,54 6,30" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<circle cx="30" cy="30" r="10" fill="currentColor"/>' +
      '<circle cx="30" cy="30" r="4" fill="var(--cd-back-bg)"/>' +
      '</svg>';
  }

  var patternSvg = '';
  if (bs === 'sunburst') {
    var rays = '';
    for (var a = 0; a < 180; a += 15) {
      rays += '<line x1="50" y1="-20" x2="50" y2="160" stroke="currentColor" stroke-width="1.2" opacity="0.22" transform="rotate(' + a + ' 50 70)"/>';
    }
    patternSvg = '<svg class="cd-back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
      rays +
      '<rect x="10" y="10" width="80" height="120" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.55"/>' +
      '<circle cx="50" cy="70" r="26" fill="var(--cd-back-bg)" stroke="currentColor" stroke-width="1.8"/>' +
      '</svg>';
  } else if (bs === 'bauhaus-grid') {
    patternSvg = '<svg class="cd-back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
      '<rect x="8" y="8" width="42" height="62" fill="currentColor" opacity="0.16"/>' +
      '<circle cx="71" cy="39" r="20" fill="var(--cd-back-second)" opacity="0.5"/>' +
      '<polygon points="8,132 50,70 50,132" fill="var(--cd-back-second)" opacity="0.45"/>' +
      '<rect x="50" y="70" width="42" height="62" fill="currentColor" opacity="0.12"/>' +
      '<circle cx="50" cy="70" r="22" fill="var(--cd-back-bg)" stroke="currentColor" stroke-width="2"/>' +
      '</svg>';
  } else if (bs === 'circuit') {
    patternSvg = '<svg class="cd-back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M14 18 H38 L46 28 V48 M86 18 H62 L54 28 V48 M14 122 H38 L46 112 V92 M86 122 H62 L54 112 V92 M14 70 H28 M72 70 H86" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4"/>' +
      '<circle cx="14" cy="18" r="2.5" fill="currentColor" opacity="0.6"/><circle cx="86" cy="18" r="2.5" fill="currentColor" opacity="0.6"/>' +
      '<circle cx="14" cy="122" r="2.5" fill="currentColor" opacity="0.6"/><circle cx="86" cy="122" r="2.5" fill="currentColor" opacity="0.6"/>' +
      '<polygon points="50,42 74,70 50,98 26,70" fill="var(--cd-back-bg)" stroke="currentColor" stroke-width="1.8"/>' +
      '</svg>';
  } else if (bs === 'monogram') {
    var rings = '';
    for (var ry = 22; ry <= 118; ry += 24) {
      for (var rx = 22; rx <= 78; rx += 28) {
        rings += '<circle cx="' + rx + '" cy="' + ry + '" r="9" fill="none" stroke="currentColor" stroke-width="1" opacity="0.22"/>';
      }
    }
    patternSvg = '<svg class="cd-back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
      rings +
      '<rect x="9" y="9" width="82" height="122" rx="6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.5"/>' +
      '<circle cx="50" cy="70" r="23" fill="var(--cd-back-bg)" stroke="currentColor" stroke-width="1.8"/>' +
      '</svg>';
  } else if (bs === 'minimal-seal') {
    patternSvg = '<svg class="cd-back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
      '<rect x="10" y="10" width="80" height="120" rx="5" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.38"/>' +
      '</svg>';
  } else {
    // Guilloche diamond lattice
    var diag = '';
    for (var d = -120; d <= 140; d += 16) {
      diag += '<line x1="0" y1="' + d + '" x2="100" y2="' + (d + 100) + '" stroke="currentColor" stroke-width="0.9" opacity="0.22"/>';
      diag += '<line x1="100" y1="' + d + '" x2="0" y2="' + (d + 100) + '" stroke="currentColor" stroke-width="0.9" opacity="0.22"/>';
    }
    patternSvg = '<svg class="cd-back-svg" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><clipPath id="cd-bclip"><rect x="9" y="9" width="82" height="122" rx="5"/></clipPath></defs>' +
      '<g clip-path="url(#cd-bclip)">' + diag + '</g>' +
      '<rect x="9" y="9" width="82" height="122" rx="5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.65"/>' +
      '<rect x="13" y="13" width="74" height="114" rx="3.5" fill="none" stroke="currentColor" stroke-width="0.8" opacity="0.4"/>' +
      '<circle cx="50" cy="70" r="23" fill="var(--cd-back-bg)" stroke="currentColor" stroke-width="1.8"/>' +
      '</svg>';
  }

  return '<div class="cd-back cd-back--' + esc(bs) + '">' +
    patternSvg +
    '<div class="cd-back-medallion">' + emblem + '</div>' +
    '</div>';
}

function renderStandardFace(rank, suit, cfg) {
  var suitCls = 'cd-suit--' + suit.id;
  var smallSuit = suitTokenMarkup(suit.id, cfg, 'cd-idx-pip');
  var idxHtml = '<span class="cd-idx-rank">' + esc(rank) + '</span>' + smallSuit;
  var corners =
    '<div class="cd-corner cd-corner--tl">' + idxHtml + '</div>' +
    '<div class="cd-corner cd-corner--br">' + idxHtml + '</div>' +
    (cfg.indexStyle === 'four-corner'
      ? '<div class="cd-corner cd-corner--tr">' + idxHtml + '</div><div class="cd-corner cd-corner--bl">' + idxHtml + '</div>'
      : '');

  var center = '';
  if (rank === 'A') {
    center = renderAceCenter(suit.id, cfg);
  } else if (rank === 'K' || rank === 'Q' || rank === 'J') {
    center = renderCourtCenter(rank, suit.id, cfg);
  } else if (cfg.artMode === 'typographic' || cfg.theme === 'minimal') {
    center = '<div class="cd-ace-wrap cd-ace-wrap--typo">' +
      '<span class="cd-typo-num">' + esc(rank) + '</span>' +
      suitTokenMarkup(suit.id, cfg, 'cd-typo-sub') +
      '</div>';
  } else {
    var coords = PIP_LAYOUTS[rank] || [];
    var pips = '';
    for (var i = 0; i < coords.length; i++) {
      var pt = coords[i];
      pips += '<span class="cd-pip' + (pt[2] ? ' cd-pip--flip' : '') + '" style="left:' + pt[0] + '%;top:' + pt[1] + '%">' +
        suitTokenMarkup(suit.id, cfg, 'cd-pip-glyph') +
        '</span>';
    }
    center = '<div class="cd-pips">' + pips + '</div>';
  }

  return '<div class="cd-face ' + suitCls + ' cd-face--rank-' + esc(rank) + '">' +
    '<div class="cd-frame"></div>' +
    corners +
    '<div class="cd-center">' + center + '</div>' +
    '</div>';
}

function buildFullDeck(cfg) {
  var backHtml = renderCardBack(cfg);
  var cards = [];
  for (var s = 0; s < SUITS.length; s++) {
    var suit = SUITS[s];
    for (var r = 0; r < RANKS.length; r++) {
      var rank = RANKS[r];
      var id = rank + suit.code;
      cards.push({
        id: id,
        rank: rank,
        rankValue: r + 1,
        suit: suit.id,
        suitCode: suit.code,
        suitSym: suit.sym,
        pair: suit.pair,
        isRed: suit.pair === 'warm',
        label: rank + ' of ' + suit.label,
        faceHtml: renderStandardFace(rank, suit, cfg),
      });
    }
  }
  cards.push({
    id: 'JOKER1',
    rank: 'JOKER',
    rankValue: 0,
    suit: 'hearts',
    suitCode: 'J1',
    suitSym: '\u2605',
    pair: 'warm',
    isRed: true,
    label: 'Lead Joker',
    faceHtml: renderJokerFace(true, cfg),
  });
  cards.push({
    id: 'JOKER2',
    rank: 'JOKER',
    rankValue: 0,
    suit: 'spades',
    suitCode: 'J2',
    suitSym: '\u2606',
    pair: 'dark',
    isRed: false,
    label: 'Second Joker',
    faceHtml: renderJokerFace(false, cfg),
  });
  return { cards: cards, backHtml: backHtml };
}

function findTargetId(inputs) {
  var r = String(inputs.targetRank || 'A');
  if (r === 'JOKER1' || r === 'JOKER2' || r === 'BACK') return r;
  var suitMap = { spades: 'S', hearts: 'H', diamonds: 'D', clubs: 'C' };
  var sc = suitMap[String(inputs.targetSuit || 'spades')] || 'S';
  return r + sc;
}

function selectVisibleCards(deck, inputs, layout) {
  var byId = {};
  for (var i = 0; i < deck.cards.length; i++) byId[deck.cards[i].id] = deck.cards[i];
  var targetId = findTargetId(inputs);

  if (layout.kind === 'single') {
    if (targetId === 'BACK') {
      return [{ id: 'BACK', label: 'Card Back', showBack: true, faceHtml: byId.AS.faceHtml }];
    }
    var picked = byId[targetId] || byId.AS;
    return [{ id: picked.id, label: picked.label, showBack: false, faceHtml: picked.faceHtml }];
  }

  if (inputs.layoutMode === 'court-showcase') {
    var showcaseIds = ['AS', 'KH', 'QD', 'JC', 'AH', 'KS', 'JOKER1', 'BACK'];
    return showcaseIds.map(function (cid) {
      if (cid === 'BACK') return { id: 'BACK', label: 'Card Back', showBack: true, faceHtml: byId.AS.faceHtml };
      var c = byId[cid] || byId.AS;
      return { id: c.id, label: c.label, showBack: false, faceHtml: c.faceHtml };
    });
  }

  if (layout.kind === '9up') {
    var page = Math.round(clamp(inputs.sheetPage, 1, 6, 1));
    var start = (page - 1) * 9;
    return deck.cards.slice(start, start + 9).map(function (c) {
      return { id: c.id, label: c.label, showBack: false, faceHtml: c.faceHtml };
    });
  }

  if (layout.kind === 'spread') {
    var fanIds = ['AS', 'KH', 'QD', 'JC', '10S', 'AH', 'KD', 'QC', 'JS', 'AD', 'KC', 'AC', 'JOKER1'];
    if (targetId !== 'BACK' && fanIds.indexOf(targetId) === -1 && byId[targetId]) {
      fanIds[0] = targetId;
    }
    var list = fanIds.map(function (cid, idx) {
      var c = byId[cid] || deck.cards[idx];
      return { id: c.id, label: c.label, showBack: false, faceHtml: c.faceHtml, isTarget: c.id === targetId };
    });
    // Add two face-down shoe cards for riffle/deal choreography
    list.push({ id: 'SHOE1', label: 'Deck Back', showBack: true, faceHtml: byId.KS.faceHtml });
    list.push({ id: 'SHOE2', label: 'Deck Back', showBack: true, faceHtml: byId.QH.faceHtml });
    return list;
  }

  // Uncut press sheet: all 54 cards in 9 x 6 order
  return deck.cards.map(function (c) {
    return { id: c.id, label: c.label, showBack: false, faceHtml: c.faceHtml, isTarget: c.id === targetId };
  });
}

function placeSlots(items, layout, inputs) {
  var W = layout.w;
  var H = layout.h;
  var radiusMm = clamp(inputs.cornerRadiusMm, 0, 8, 3.5);
  var placed = [];
  var cutTicks = [];

  if (layout.kind === 'single') {
    var rxPct = round3((radiusMm / W) * 100);
    placed.push({
      idx: 0,
      id: items[0].id,
      label: items[0].label,
      showBack: items[0].showBack,
      isTarget: true,
      faceHtml: items[0].faceHtml,
      xPct: 0,
      yPct: 0,
      wPct: 100,
      hPct: 100,
      rot: 0,
      rxPct: rxPct,
    });
    return { placed: placed, cutTicks: cutTicks, cardAspect: round3(W / H) };
  }

  if (layout.kind === 'spread') {
    // Tabletop fan: 13 fanned cards in a sweeping casino arc + 2 stacked shoe backs
    var fanCount = items.length - 2;
    for (var fi = 0; fi < items.length; fi++) {
      var item = items[fi];
      if (fi >= fanCount) {
        var sIdx = fi - fanCount;
        placed.push({
          idx: fi,
          id: item.id,
          label: item.label,
          showBack: true,
          isTarget: false,
          faceHtml: item.faceHtml,
          xPct: round3(8.5 + sIdx * 0.45),
          yPct: round3(58 - sIdx * 0.65),
          wPct: 14.5,
          hPct: 32.5,
          rot: round3(-6 + sIdx * 2),
          rxPct: 5.5,
        });
      } else {
        var u = fanCount > 1 ? fi / (fanCount - 1) : 0.5;
        var ang = (u - 0.5) * 68;
        var rad = (ang * Math.PI) / 180;
        var cx = 54 + Math.sin(rad) * 29;
        var cy = 54 - Math.cos(rad) * 16 + Math.abs(u - 0.5) * 10;
        placed.push({
          idx: fi,
          id: item.id,
          label: item.label,
          showBack: item.showBack,
          isTarget: !!item.isTarget,
          faceHtml: item.faceHtml,
          xPct: round3(cx - 7.6),
          yPct: round3(cy - 17),
          wPct: 15.2,
          hPct: 34,
          rot: round3(ang * 0.72),
          rxPct: 5.5,
        });
      }
    }
    return { placed: placed, cutTicks: cutTicks, cardAspect: 0.714 };
  }

  // Grid or 9-up physical sheet in mm
  var cols = layout.cols;
  var rows = layout.rows;
  var padX = layout.padX;
  var padY = layout.padY;
  var gapX = layout.gapX;
  var gapY = layout.gapY;
  var cellW = layout.cardW || (W - 2 * padX - (cols - 1) * gapX) / cols;
  var cellH = layout.cardH || (H - 2 * padY - (rows - 1) * gapY) / rows;
  // Hold poker proportion inside grid cells when unconstrained
  if (!layout.cardW) {
    var targetRatio = 63.5 / 88.9;
    if (cellW / cellH > targetRatio) {
      cellW = cellH * targetRatio;
      padX = (W - cols * cellW - (cols - 1) * gapX) / 2;
    } else {
      cellH = cellW / targetRatio;
      padY = (H - rows * cellH - (rows - 1) * gapY) / 2;
    }
  }

  var cardRxPct = round3((radiusMm / cellW) * 100);

  for (var i = 0; i < items.length; i++) {
    var r = Math.floor(i / cols);
    var c = i % cols;
    var xMm = padX + c * (cellW + gapX);
    var yMm = padY + r * (cellH + gapY);
    placed.push({
      idx: i,
      id: items[i].id,
      label: items[i].label,
      showBack: items[i].showBack,
      isTarget: !!items[i].isTarget,
      faceHtml: items[i].faceHtml,
      xPct: round3((xMm / W) * 100),
      yPct: round3((yMm / H) * 100),
      wPct: round3((cellW / W) * 100),
      hPct: round3((cellH / H) * 100),
      rot: 0,
      rxPct: cardRxPct,
    });
  }

  // Outer guillotine crop ticks in the sheet margin (in viewBox 0..W x 0..H mm)
  if (inputs.cutLines !== false) {
    var tickLen = Math.min(5.5, Math.max(2, Math.min(padX, padY) * 0.55));
    var tickOff = Math.min(2, Math.min(padX, padY) * 0.2);
    for (var cc = 0; cc < cols; cc++) {
      var lx = padX + cc * (cellW + gapX);
      var rx = lx + cellW;
      var xs = gapX === 0 && cc > 0 ? [rx] : [lx, rx];
      if (gapX === 0 && cc === 0) xs = [lx, rx];
      for (var xi = 0; xi < xs.length; xi++) {
        var xx = round3(xs[xi]);
        cutTicks.push({ x1: xx, y1: round3(padY - tickOff - tickLen), x2: xx, y2: round3(padY - tickOff) });
        cutTicks.push({ x1: xx, y1: round3(H - padY + tickOff), x2: xx, y2: round3(H - padY + tickOff + tickLen) });
      }
    }
    for (var rr = 0; rr < rows; rr++) {
      var ty = padY + rr * (cellH + gapY);
      var by = ty + cellH;
      var ys = gapY === 0 && rr > 0 ? [by] : [ty, by];
      if (gapY === 0 && rr === 0) ys = [ty, by];
      for (var yi = 0; yi < ys.length; yi++) {
        var yy = round3(ys[yi]);
        cutTicks.push({ x1: round3(padX - tickOff - tickLen), y1: yy, x2: round3(padX - tickOff), y2: yy });
        cutTicks.push({ x1: round3(W - padX + tickOff), y1: yy, x2: round3(W - padX + tickOff + tickLen), y2: yy });
      }
    }
  }

  return { placed: placed, cutTicks: cutTicks, cardAspect: round3(cellW / cellH) };
}

function modelValues(model) {
  var out = {};
  for (var i = 0; i < model.length; i++) out[model[i].id] = model[i].value;
  return out;
}

function assetUrl(val) {
  return val && typeof val === 'object' && typeof val.url === 'string' ? val.url : '';
}

async function computeDeck(ctx) {
  var inputs = modelValues(ctx.model);
  var layoutMode = Object.prototype.hasOwnProperty.call(LAYOUTS, String(inputs.layoutMode))
    ? String(inputs.layoutMode)
    : 'uncut-sheet';
  var layout = LAYOUTS[layoutMode];

  var pal = await resolveBrandPalette(inputs);
  var darkFace = luminance(pal.cardFace) < 0.25;
  var darkBack = luminance(pal.backGround) < 0.25;
  var logos = await resolveLogoPair(inputs.brandLogo !== false, darkFace, darkBack);
  var catalogIcons = await resolveCatalogIcons(inputs.artMode === 'brand-icons');

  var cfg = {
    theme: String(inputs.theme || 'swiss'),
    artMode: String(inputs.artMode || 'illustrations'),
    emojiTheme: String(inputs.emojiTheme || 'classic'),
    backStyle: String(inputs.backStyle || 'lattice'),
    indexStyle: String(inputs.indexStyle || 'standard'),
    heading: String(inputs.heading || '').trim(),
    subheading: String(inputs.subheading || '').trim(),
    faceLogo: logos.faceLogo,
    backLogo: logos.backLogo,
    customImageUrl: assetUrl(inputs.image),
    backImageUrl: assetUrl(inputs.backImage),
    catalogIcons: catalogIcons,
  };

  var deck = buildFullDeck(cfg);
  var visible = selectVisibleCards(deck, inputs, layout);
  var geom = placeSlots(visible, layout, inputs);

  var showSheetMarks = inputs.sheetMarks !== false && layout.kind !== 'single' && layout.kind !== 'spread';
  var motion = String(inputs.motion || 'none');
  var hasMotion = motion !== 'none';
  var speed = clamp(inputs.speed, 0.4, 2.5, 1);
  var seed = Math.round(clamp(inputs.seed, 1, 99999, 52));
  var targetId = findTargetId(inputs);

  var colophon = [
    cfg.heading || 'Card Deck',
    cfg.subheading,
    layout.unit === 'mm' ? layout.w + ' \u00D7 ' + layout.h + ' mm' : layout.w + ' \u00D7 ' + layout.h + ' px',
    'Seed #' + seed,
  ].filter(Boolean).join(' \u00B7 ');

  // Compact solitaire + interactive stage payload carrying all 52 playing cards + backHtml.
  var gameCards = deck.cards.slice(0, 52).map(function (c) {
    return {
      id: c.id,
      rank: c.rank,
      val: c.rankValue,
      suit: c.suit,
      sym: c.suitSym,
      red: c.isRed,
      faceHtml: c.faceHtml,
    };
  });

  var stagePayload = {
    motion: motion,
    speed: speed,
    seed: seed,
    targetId: targetId,
    layoutMode: layoutMode,
    theme: cfg.theme,
    heading: cfg.heading || 'Lolly Card Parlour',
    backHtml: deck.backHtml,
    cards: gameCards,
  };

  return {
    layoutMode: layoutMode,
    layoutKind: layout.kind,
    viewW: layout.w,
    viewH: layout.h,
    trimUnit: layout.unit,
    theme: cfg.theme,
    artMode: cfg.artMode,
    indexStyle: cfg.indexStyle,
    suitPalette: String(inputs.suitPalette || 'brand-duo'),
    isTintGround: pal.isTintGround,
    showCutLines: inputs.cutLines !== false && layout.kind !== 'single' && layout.kind !== 'spread',
    showSheetMarks: showSheetMarks,
    hasMotion: hasMotion,
    motion: motion,

    sheetBg: pal.sheetBg,
    sheetInk: pal.sheetInk,
    cardFace: pal.cardFace,
    cardInk: pal.cardInk,
    accentColor: pal.accent,
    secondColor: pal.secondary,
    edgeColor: pal.edge,
    suitSpades: pal.suitS,
    suitHearts: pal.suitH,
    suitDiamonds: pal.suitD,
    suitClubs: pal.suitC,
    backBg: pal.backGround,
    backInk: pal.backInk,
    backSecond: pal.backSecond,

    barSwatches: pal.barSwatches.map(function (hex, idx) {
      return { hex: hex, idx: idx + 1 };
    }),
    colophon: colophon,
    backHtml: deck.backHtml,
    placedCards: geom.placed,
    cutTicks: geom.cutTicks,
    stageJson: JSON.stringify(stagePayload).replace(/</g, '\\u003c'),
  };
}

function onInit(ctx) {
  return computeDeck(ctx);
}

function onInput(ctx) {
  return computeDeck(ctx);
}
