/* global host */
/**
 * Pricing Table hooks.
 *
 * Reads the `data` table into the lists the logic-less template prints: one
 * entry per plan column, one entry per feature row, and a resolved colour set.
 * DOM-free and memoized on the input values, so the CLI and the node tests run
 * the same path the web shell does. Nothing here throws: a table that cannot be
 * read comes back as an `error` note the template renders in place.
 *
 * The table convention, mirrored in the input help:
 *   column 0        feature names
 *   columns 1..n    one plan each
 *   row 0           the price line
 *   named rows      anywhere after the price row, a row whose first cell reads
 *                   "Tagline"/"Subtitle" (a subtitle per plan), "Button"/"CTA"
 *                   (each plan's own button text - a price makes a buy button),
 *                   or "Link"/"URL" (each plan's destination - the button turns
 *                   into a real link). The first of each kind wins.
 *   every other row one feature each
 *
 * Cell grammar: yes / y / true / check / tick (or a check mark) draws a tick;
 * no / n / false / x / cross / - (or a cross mark) draws a cross; anything else
 * prints as text, with a leading > < ^ v run through the template's `arrow`
 * helper. Matching is case-folded, trimmed, and blind to emoji variation
 * selectors, so a mark pasted from a spreadsheet reads the same as a typed one.
 */

// === lolly:rules - generated from community/pricing-table/rules.json; edit rules.json and run node scripts/compile-tool-rules.ts ===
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
    "plans": {
      "order": [
        "heading",
        "subheading",
        "table",
        "footnote"
      ],
      "firstRow": "price",
      "shapes": {
        "tall": "card-per-plan",
        "square": "columns",
        "wide": "columns",
        "banner": "columns"
      },
      "holds": {
        "minTextPx": 12,
        "minColPx": 120,
        "footnote": true
      },
      "overflow": {
        "columns": [
          "refuse"
        ],
        "rows": [
          "grow",
          "page"
        ]
      }
    },
    "comparison": {
      "order": [
        "heading",
        "subheading",
        "table",
        "footnote"
      ],
      "firstRow": "row",
      "shapes": {
        "tall": "card-per-plan",
        "square": "columns",
        "wide": "columns",
        "banner": "columns"
      },
      "holds": {
        "minTextPx": 12,
        "minColPx": 120,
        "footnote": true
      },
      "overflow": {
        "columns": [
          "refuse"
        ],
        "rows": [
          "grow",
          "page"
        ]
      }
    }
  }
};
// === /lolly:rules ===

var _lastRefusal = '';

function _pickShapeClass(aspect) {
  var classes = (TOOL_RULES.shared && TOOL_RULES.shared['shape-classes'] && TOOL_RULES.shared['shape-classes'].classes) || [];
  for (var i = 0; i < classes.length; i++) {
    var c = classes[i];
    var minOk = typeof c.minAspect !== 'number' || aspect >= c.minAspect;
    var maxOk = typeof c.maxAspect !== 'number' || aspect < c.maxAspect;
    if (minOk && maxOk) return c.id;
  }
  return aspect >= 2.2 ? 'banner' : aspect >= 1.2 ? 'wide' : aspect >= 0.85 ? 'square' : 'tall';
}

var TICK_WORDS = ['yes', 'y', 'true', 'check', 'tick', 'included', '✓', '✔', '✅', '☑'];
var CROSS_WORDS = ['no', 'n', 'false', 'x', 'cross', '-', '–', '—', '✗', '✘', '✕', '✖', '×', '☒', '❌', '❎'];

// Emoji presentation selectors. A check mark from a picker or a spreadsheet
// arrives as the glyph plus U+FE0F, so strip both selectors before matching or
// "✔️" reads as plain text while a bare "✔" reads as a tick.
var VARIATION_SELECTORS = /[\uFE0E\uFE0F]/g;

// Fallbacks for every colour input. A colour default is a token alias that
// resolves to '' on a brand with no tokens, so each one needs a literal here.
// There is no ink fallback: the text colour is derived from the paper, never
// taken as an input (see _ink).
var PAPER_FALLBACK = '#f7f8fa';
var ACCENT_FALLBACK = '#2563eb';

// The two inks the text can settle on, picked by the paper's own lightness.
// Not pure black/white: a soft slate on light paper and a soft white on dark
// read as considered rather than stark.
var INK_ON_LIGHT = '#17232b';
var INK_ON_DARK = '#f3f6f8';

function _str(v) {
  return String(v == null ? '' : v).trim();
}

function _int(v, fallback) {
  var n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

// Accept #rgb or #rrggbb (with or without the hash); anything else takes the
// fallback, so a blank token alias can never paint a transparent sheet.
function _hex(v, fallback) {
  var m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(_str(v));
  if (!m) return fallback;
  var h = m[1].toLowerCase();
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return '#' + h;
}

function _rgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

// Straight 8-bit blend. Not perceptual, but these are hairlines and panel
// washes derived from the user's own two colours, so a plain mix reads right
// on a light paper and on a dark one.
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

// Which of the two chip inks reads better on `hex`. APCA's Lc is a function of
// the two screen luminances alone, so the crossover between the dark ink and
// white is a single constant on APCA's own 2.4-gamma Y. 0.3441 is that
// crossover, solved against the engine's apcaContrast (color-tools.ts): it
// picks the same side as the engine on 99.7% of the sRGB cube, where a plain
// 8-bit brightness test misses 4% of it by as much as 16 Lc.
var ON_DARK = '#111417';
var ON_LIGHT = '#ffffff';
var APCA_POLARITY_Y = 0.3441;

function _apcaY(hex) {
  var c = _rgb(hex);
  return 0.2126729 * Math.pow(c[0] / 255, 2.4)
    + 0.7151522 * Math.pow(c[1] / 255, 2.4)
    + 0.0721750 * Math.pow(c[2] / 255, 2.4);
}

function _onColor(hex) {
  return _apcaY(hex) > APCA_POLARITY_Y ? ON_DARK : ON_LIGHT;
}

// The text colour, derived from the paper rather than taken as an input: dark
// ink on a light sheet, light ink on a dark one, on the same APCA crossover the
// badge ink uses.
function _ink(paper) {
  return _apcaY(paper) > APCA_POLARITY_Y ? INK_ON_LIGHT : INK_ON_DARK;
}

// Only web-safe schemes reach a button's href, so an exported sheet can never
// carry a live handler. A bare domain ("suse.com") is promoted to https; a
// relative path or an in-page anchor passes through; javascript:, data: and
// file: drop the link and leave a plain-text button.
function _safeHref(v) {
  var s = _str(v);
  if (s === '') return '';
  if (/^(#|\/|\.\.?\/|\?)/.test(s)) return s;
  var m = /^([a-z][a-z0-9+.-]*):/i.exec(s);
  if (!m) return 'https://' + s;
  var scheme = m[1].toLowerCase();
  if (scheme === 'http' || scheme === 'https' || scheme === 'mailto' || scheme === 'tel') return s;
  return '';
}

function _kindOf(raw) {
  var s = _str(raw).replace(VARIATION_SELECTORS, '');
  if (s === '') return 'text';
  var k = s.toLowerCase();
  if (TICK_WORDS.indexOf(k) >= 0) return 'tick';
  if (CROSS_WORDS.indexOf(k) >= 0) return 'cross';
  return 'text';
}

function _palette(args) {
  var paper = _hex(args.background, PAPER_FALLBACK);
  var accent = _hex(args.accent, ACCENT_FALLBACK);
  var ink = _ink(paper);
  // transparentBg only clears the outer sheet; card/edge/tint mixes below still
  // derive from the chosen paper colour so the plan panels keep their design.
  var transparent = args.transparentBg === true || args.transparentBg === 'true';
  return {
    inkColor: ink,
    paperColor: transparent ? 'transparent' : paper,
    accentColor: accent,
    onAccentColor: _onColor(accent),
    cardColor: _mix(paper, ink, 0.05),
    edgeColor: _mix(paper, ink, 0.18),
    mutedColor: _mix(ink, paper, 0.42),
    tintColor: _mix(paper, accent, 0.14),
  };
}

function _blank(args, note) {
  var out = _palette(args);
  out.error = note;
  out.ctaText = _str(args.cta);
  out.hasButtons = false;
  out.tiers = [];
  out.rows = [];
  out.tierCount = 0;
  out.featureCount = 0;
  out.gridCols = '1fr';
  return out;
}

// The first cell of a row, matched against the named-row heads.
var TAGLINE_HEAD = /^(tagline|subtitle)$/i;
var BUTTON_HEAD = /^(button|cta|action)$/i;
var LINK_HEAD = /^(link|links|url|href)$/i;

function _build(args) {
  var table = args.data && typeof args.data === 'object' && !Array.isArray(args.data) ? args.data : null;
  var columns = table && Array.isArray(table.columns) ? table.columns.map(_str) : [];
  var rawRows = table && Array.isArray(table.rows) ? table.rows : [];

  if (columns.length < 2) {
    return _blank(args, 'Add at least two columns: feature names in the first one, then a column per plan.');
  }
  if (rawRows.length === 0) {
    return _blank(args, 'Add a first row with each plan price, then one row per feature.');
  }

  // Square the grid off. The engine normalizes a table on the way in, but a
  // hook is also driven straight from test state and from a hand-written URL,
  // so pad short rows here too: a missing cell is empty text, never a cross.
  var rows = rawRows.map(function (r) {
    var cells = [];
    for (var i = 0; i < columns.length; i++) cells.push(_str(Array.isArray(r) ? r[i] : ''));
    return cells;
  });

  var kind = args.kind === 'comparison' ? 'comparison' : 'plans';
  var isComparison = kind === 'comparison';
  // Pull the named rows (tagline / button / link) out of the grid, first of
  // each wins; in plans kind row 0 is the price line, in comparison kind row 0
  // is a normal comparison row.
  var priceRow = isComparison ? null : rows[0];
  var taglineRow = null;
  var buttonRow = null;
  var linkRow = null;
  var featureRows = [];
  for (var i = isComparison ? 0 : 1; i < rows.length; i++) {
    var head = rows[i][0];
    if (!taglineRow && TAGLINE_HEAD.test(head)) { taglineRow = rows[i]; continue; }
    if (!buttonRow && BUTTON_HEAD.test(head)) { buttonRow = rows[i]; continue; }
    if (!linkRow && LINK_HEAD.test(head)) { linkRow = rows[i]; continue; }
    featureRows.push(rows[i]);
  }

  var pal = _palette(args);
  var highlight = _int(args.highlight, 0);
  var label = _str(args.highlightLabel);
  var globalCta = _str(args.cta);
  var lastIndex = featureRows.length - 1;

  var anyButton = false;
  var tiers = [];
  for (var col = 1; col < columns.length; col++) {
    var featured = highlight >= 1 && highlight === col;
    var cells = featureRows.map(function (r, k) {
      var text = r[col];
      var kind = _kindOf(text);
      return {
        kind: kind,
        tick: kind === 'tick',
        cross: kind === 'cross',
        isText: kind === 'text',
        text: kind === 'text' ? text : '',
        glyph: kind === 'tick' ? pal.accentColor : pal.mutedColor,
        highlighted: featured,
        first: k === 0,
        last: k === lastIndex,
      };
    });
    // The Button row, when present, is authoritative per plan: an empty cell
    // means no button, an empty gap under that plan - NOT a fall-back to the
    // global label. With no Button row at all, the global label sits under every
    // plan. A per-plan link turns that plan's button into an <a>.
    var ctaLabel = buttonRow ? _str(buttonRow[col]) : globalCta;
    if (ctaLabel) anyButton = true;
    tiers.push({
      name: columns[col],
      price: priceRow ? priceRow[col] : '',
      tagline: taglineRow ? taglineRow[col] : '',
      highlighted: featured,
      badge: featured ? label : '',
      ctaLabel: ctaLabel,
      href: linkRow ? _safeHref(linkRow[col]) : '',
      cells: cells.map(function (cell, k) {
        return Object.assign({}, cell, { featureName: featureRows[k][0] });
      }),
    });
  }

  // The same cells again, walked by feature row, for the flat grid layout.
  var featureLines = featureRows.map(function (r, k) {
    var isAlt = k % 2 === 1;
    return {
      name: r[0],
      first: k === 0,
      last: k === lastIndex,
      alt: isAlt,
      cells: tiers.map(function (t) {
        return Object.assign({}, t.cells[k], { alt: isAlt });
      }),
    };
  });

  var layout = _str(args.layout) || 'cards';
  var visualStyle = _str(args.visualStyle) || 'classic';
  var hasHighlight = highlight >= 1 && highlight <= tiers.length;
  var gridCols;
  if (layout === 'spotlight' && hasHighlight) {
    var parts = ['1.3fr'];
    for (var ti = 0; ti < tiers.length; ti++) {
      parts.push(tiers[ti].highlighted ? 'minmax(0, 1.48fr)' : 'minmax(0, 0.92fr)');
    }
    gridCols = parts.join(' ');
  } else {
    gridCols = '1.5fr repeat(' + tiers.length + ', minmax(0, 1fr))';
  }

  var out = pal;
  out.kind = kind;
  out.isComparison = isComparison;
  out.error = '';
  out.ctaText = globalCta;
  out.hasButtons = anyButton;
  out.footnoteText = _str(args.footnote);
  out.tiers = tiers;
  out.rows = featureLines;
  out.tierCount = tiers.length;
  out.featureCount = featureRows.length;
  out.gridCols = gridCols;
  out.layout = layout;
  out.visualStyle = visualStyle;
  return out;
}

var _memoKey = null;
var _memoResult = null;

function compute(args) {
  var key;
  try {
    key = JSON.stringify(args);
  } catch (e) {
    key = null;
  }
  if (key !== null && key === _memoKey) return _memoResult;

  var result;
  try {
    result = _build(args);
  } catch (err) {
    result = _blank(args, 'Could not read this table. Check the pasted grid and try again.');
  }
  _memoKey = key;
  _memoResult = result;
  return result;
}

function _args(model) {
  return Object.fromEntries(model.map(function (i) { return [i.id, i.value]; }));
}

function onInit({ model, canvasSize }) {
  return surfaceRender(model, canvasSize);
}

function onInput({ model, canvasSize }) {
  return surfaceRender(model, canvasSize);
}

function beforeExport() {
  if (_lastRefusal) throw new Error(_lastRefusal);
}

async function surfaceRender(model, canvasSize) {
  var values = _args(model);
  var palette = await toolSurface(values, {}, model);
  values = Object.assign({}, values, { background: palette.surfacePaper, color: palette.surfaceInk, _surfacePaper: palette.surfacePaper, _surfaceInk: palette.surfaceInk });
  var result = await compute(values);
  var canvasW = (canvasSize && Number(canvasSize.width) > 0) ? Number(canvasSize.width) : 1600;
  var canvasH = (canvasSize && Number(canvasSize.height) > 0) ? Number(canvasSize.height) : 1000;
  var shapeClass = _pickShapeClass(canvasW / canvasH);
  var kind = result.kind || (values.kind === 'comparison' ? 'comparison' : 'plans');
  var kindRule = (TOOL_RULES.kinds && TOOL_RULES.kinds[kind]) || {};
  var minColPx = (kindRule.holds && typeof kindRule.holds.minColPx === 'number') ? kindRule.holds.minColPx : 120;
  var minTextPx = (kindRule.holds && typeof kindRule.holds.minTextPx === 'number') ? kindRule.holds.minTextPx : 12;
  var isStackedCards = shapeClass === 'tall';
  var padX = Math.max(24, Math.round(Math.min(canvasW, canvasH) * 0.05));
  var colWidthPx = result.tierCount > 0 ? Math.round(((canvasW - padX * 2) / (1.5 + result.tierCount)) * 100) / 100 : canvasW;
  var refused = false;
  var refusalReason = '';
  var notices = Object.assign({}, palette.inputNotices || {});
  if (!isStackedCards && result.tierCount > 0 && colWidthPx < minColPx) {
    refused = true;
    refusalReason = 'Too many columns (' + result.tierCount + ') for a ' + Math.round(canvasW) + ' px wide canvas at the ' + minColPx + ' px minimum column width. Choose a wider canvas, fewer columns, or a tall canvas to stack cards.';
    notices.data = { tone: 'error', text: refusalReason };
  }
  _lastRefusal = refusalReason;
  var rowHeightPx = 48;
  var contentHeightPx = Math.round(180 + (result.featureCount || 0) * rowHeightPx + (result.footnoteText ? 48 : 0));
  if (palette.surfaceAccentText) {
    Object.assign(result, { inkColor: palette.surfaceInk, paperColor: palette.surfaceGround, accentColor: palette.surfaceAccent, onAccentColor: palette.surfaceOnAccent, cardColor: palette.surfacePanel, edgeColor: palette.surfaceEdge, mutedColor: palette.surfaceMuted, tintColor: palette.surfaceTint });
    result.tiers.forEach(function (tier) {
      tier.cells.forEach(function (cell) { cell.glyph = cell.tick ? palette.surfaceAccent : palette.surfaceMuted; });
    });
    result.rows.forEach(function (row) {
      row.cells.forEach(function (cell) { cell.glyph = cell.tick ? palette.surfaceAccent : palette.surfaceMuted; });
    });
  }
  var metrics = {
    kind: kind,
    shapeClass: shapeClass,
    isStackedCards: isStackedCards,
    canvasWidthPx: Math.round(canvasW * 100) / 100,
    canvasHeightPx: Math.round(canvasH * 100) / 100,
    tierCount: result.tierCount || 0,
    featureCount: result.featureCount || 0,
    colWidthPx: colWidthPx,
    contentHeightPx: contentHeightPx,
    minTextPx: minTextPx,
    hasFootnote: Boolean(result.footnoteText),
    refused: refused,
    refusalReason: refusalReason
  };
  return Object.assign({}, result, palette, {
    kind: kind,
    shapeClass: shapeClass,
    isStackedCards: isStackedCards,
    refused: refused,
    refusalReason: refusalReason,
    contentHeightPx: contentHeightPx,
    tableMetricsJson: JSON.stringify(metrics),
    inputNotices: notices
  });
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
