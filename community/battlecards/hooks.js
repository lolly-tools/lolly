// SPDX-License-Identifier: MPL-2.0
/* global host */

// === lolly:rules - generated from community/battlecards/rules.json; edit rules.json and run node scripts/compile-tool-rules.ts ===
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
    "battlecard": {
      "order": [
        "deck",
        "title",
        "fields",
        "footer"
      ],
      "shapes": {
        "tall": "stack",
        "square": "grid",
        "wide": "grid",
        "banner": "grid"
      },
      "holds": {
        "minTextPt": 8
      },
      "overflow": {
        "title": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "fields": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "ticket": {
      "order": [
        "title",
        "price",
        "detail",
        "code"
      ],
      "cardSizes": [
        {
          "id": "shelf-ticket",
          "label": "Shelf ticket · 85 × 55 mm",
          "widthMm": 85,
          "heightMm": 55
        },
        {
          "id": "price-ticket",
          "label": "Price ticket · 105 × 74 mm",
          "widthMm": 105,
          "heightMm": 74
        },
        {
          "id": "wristband",
          "label": "Wristband · 254 × 25.4 mm",
          "widthMm": 254,
          "heightMm": 25.4
        },
        {
          "id": "a6",
          "label": "A6 card · 105 × 148 mm",
          "widthMm": 105,
          "heightMm": 148
        }
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "title-beside-price",
        "banner": "strip"
      },
      "holds": {
        "trim": true,
        "gutterMm": 6,
        "cropMarkMm": 4,
        "minTextPt": 7
      },
      "overflow": {
        "row": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "coupon": {
      "order": [
        "tag",
        "title",
        "detail",
        "code",
        "footer"
      ],
      "cardSizes": [
        {
          "id": "coupon-dl",
          "label": "DL coupon · 210 × 99 mm",
          "widthMm": 210,
          "heightMm": 99
        },
        {
          "id": "price-ticket",
          "label": "A7 voucher · 105 × 74 mm",
          "widthMm": 105,
          "heightMm": 74
        },
        {
          "id": "a6",
          "label": "A6 coupon · 105 × 148 mm",
          "widthMm": 105,
          "heightMm": 148
        }
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "offer-beside-code",
        "banner": "strip"
      },
      "holds": {
        "trim": true,
        "gutterMm": 6,
        "cropMarkMm": 4,
        "minTextPt": 7
      },
      "overflow": {
        "row": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "tile": {
      "order": [
        "title",
        "detail",
        "footer"
      ],
      "cardSizes": [
        {
          "id": "tile-square",
          "label": "Square tile · 100 × 100 mm",
          "widthMm": 100,
          "heightMm": 100
        },
        {
          "id": "shelf-ticket",
          "label": "Card tile · 85 × 55 mm",
          "widthMm": 85,
          "heightMm": 55
        },
        {
          "id": "a6",
          "label": "A6 tile · 105 × 148 mm",
          "widthMm": 105,
          "heightMm": 148
        }
      ],
      "shapes": {
        "tall": "stack",
        "square": "centered",
        "wide": "split",
        "banner": "strip"
      },
      "holds": {
        "trim": true,
        "gutterMm": 6,
        "cropMarkMm": 4,
        "minTextPt": 8
      },
      "overflow": {
        "row": [
          "wrap",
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

var CARD_SIZES = {
  'shelf-ticket': { widthMm: 85, heightMm: 55 },
  'price-ticket': { widthMm: 105, heightMm: 74 },
  'coupon-dl': { widthMm: 210, heightMm: 99 },
  'wristband': { widthMm: 254, heightMm: 25.4 },
  'tile-square': { widthMm: 100, heightMm: 100 },
  'a6': { widthMm: 105, heightMm: 148 }
};

var SHEET_SIZES = {
  'a4-nup': { widthMm: 210, heightMm: 297 },
  'a4-land-nup': { widthMm: 297, heightMm: 210 },
  'a3-nup': { widthMm: 420, heightMm: 297 },
  'letter-nup': { widthMm: 215.9, heightMm: 279.4 }
};

function round2(n) {
  return Math.round(n * 100) / 100;
}

function pickShapeClass(aspect) {
  var classes = (TOOL_RULES.shared && TOOL_RULES.shared['shape-classes'] && TOOL_RULES.shared['shape-classes'].classes) || [];
  for (var i = 0; i < classes.length; i++) {
    var c = classes[i];
    var minOk = typeof c.minAspect !== 'number' || aspect >= c.minAspect;
    var maxOk = typeof c.maxAspect !== 'number' || aspect < c.maxAspect;
    if (minOk && maxOk) return c.id;
  }
  return aspect >= 2.2 ? 'banner' : aspect >= 1.2 ? 'wide' : aspect >= 0.85 ? 'square' : 'tall';
}

function parseTableRows(data) {
  if (!data) return [];
  if (typeof data === 'object' && Array.isArray(data.rows)) {
    var cols = Array.isArray(data.columns) ? data.columns : [];
    return data.rows.map(function (row) {
      var cells = Array.isArray(row) ? row : [];
      var title = String(cells[0] != null ? cells[0] : '').trim();
      var fields = [];
      for (var i = 1; i < cells.length; i++) {
        var val = String(cells[i] != null ? cells[i] : '').trim();
        if (!val) continue;
        fields.push({ label: String(cols[i] != null ? cols[i] : ('Field ' + i)), value: val });
      }
      return { title: title, fields: fields };
    }).filter(function (r) { return r.title || r.fields.length > 0; });
  }
  if (typeof data === 'string' && data.trim()) {
    var lines = data.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    var sep = lines[0].indexOf('\t') !== -1 ? '\t' : ',';
    var headers = lines[0].split(sep).map(function (s) { return s.trim(); });
    return lines.slice(1).map(function (line) {
      var parts = line.split(sep).map(function (s) { return s.trim(); });
      var fields = [];
      for (var i = 1; i < parts.length; i++) {
        if (parts[i]) fields.push({ label: headers[i] || ('Field ' + i), value: parts[i] });
      }
      return { title: parts[0] || '', fields: fields };
    }).filter(function (r) { return r.title || r.fields.length > 0; });
  }
  return [];
}

function computeCardsLayout(values, palette, canvasSize) {
  var kind = (typeof values.kind === 'string' && ['battlecard', 'ticket', 'coupon', 'tile'].indexOf(values.kind) !== -1) ? values.kind : 'battlecard';
  var kindRule = (TOOL_RULES.kinds && TOOL_RULES.kinds[kind]) || {};
  var minTextPt = (kindRule.holds && typeof kindRule.holds.minTextPt === 'number') ? kindRule.holds.minTextPt : 7;
  var minTextPx = round2(minTextPt * (96 / 72));
  var refused = false;
  var refusalReason = '';
  var notices = Object.assign({}, palette.inputNotices || {});

  if (kind === 'battlecard') {
    var bcW = (canvasSize && Number(canvasSize.width) > 0) ? Number(canvasSize.width) : (values.orientation === 'portrait' ? 900 : 1200);
    var bcH = (canvasSize && Number(canvasSize.height) > 0) ? Number(canvasSize.height) : (values.orientation === 'portrait' ? 1200 : 900);
    var bcShape = pickShapeClass(bcW / bcH);
    _lastRefusal = '';
    return {
      kind: kind,
      isBattlecard: true,
      isNupSheet: false,
      shapeClass: bcShape,
      refused: false,
      refusalReason: '',
      cardsMetricsJson: JSON.stringify({
        kind: kind,
        shapeClass: bcShape,
        canvasWidthPx: round2(bcW),
        canvasHeightPx: round2(bcH),
        minTextPx: minTextPx,
        isNupSheet: false,
        cols: 1,
        rows: 1,
        cardsPerSheet: 1,
        refused: false,
        refusalReason: ''
      }),
      inputNotices: notices
    };
  }

  var cardSpec = CARD_SIZES[values.cardSize] || CARD_SIZES['shelf-ticket'];
  var cardWmm = cardSpec.widthMm;
  var cardHmm = cardSpec.heightMm;
  var cardWpx = cardWmm * PX_PER_MM;
  var cardHpx = cardHmm * PX_PER_MM;
  var cardShape = pickShapeClass(cardWmm / cardHmm);

  var sheetSpec = SHEET_SIZES[values.sheetSize] || null;
  var isNupSheet = Boolean(sheetSpec);
  var gutterMm = Math.max(0, Number(values.gutterMm != null ? values.gutterMm : 6) || 0);
  var cropMarks = values.cropMarks !== false && values.cropMarks !== 'false';
  var marginMm = isNupSheet ? (cropMarks ? 10 : 6) : 0;

  var sheetWmm = isNupSheet ? sheetSpec.widthMm : cardWmm;
  var sheetHmm = isNupSheet ? sheetSpec.heightMm : cardHmm;
  if (!isNupSheet && canvasSize && Number(canvasSize.width) > 0 && Number(canvasSize.height) > 0) {
    var cw = Number(canvasSize.width);
    var ch = Number(canvasSize.height);
    var isDefaultCanvas = Math.abs(cw - 1200) < 0.5 && Math.abs(ch - 900) < 0.5;
    if (!isDefaultCanvas) {
      cardWpx = cw;
      cardHpx = ch;
      cardWmm = round2(cw / PX_PER_MM);
      cardHmm = round2(ch / PX_PER_MM);
      sheetWmm = cardWmm;
      sheetHmm = cardHmm;
      cardShape = pickShapeClass(cardWmm / cardHmm);
    }
  }

  var sheetWpx = sheetWmm * PX_PER_MM;
  var sheetHpx = sheetHmm * PX_PER_MM;
  var cols = 1;
  var rows = 1;
  var cardsPerSheet = 1;

  if (isNupSheet) {
    var usableW = sheetWmm - marginMm * 2;
    var usableH = sheetHmm - marginMm * 2;
    if (cardWmm > usableW + 0.01 || cardHmm > usableH + 0.01) {
      refused = true;
      refusalReason = 'Card trim (' + cardWmm + ' × ' + cardHmm + ' mm) is larger than the printable area (' + round2(usableW) + ' × ' + round2(usableH) + ' mm) of this sheet. Choose a larger sheet or a smaller card size.';
      cols = 0;
      rows = 0;
      cardsPerSheet = 0;
    } else {
      cols = Math.max(1, Math.floor((usableW + gutterMm) / (cardWmm + gutterMm)));
      rows = Math.max(1, Math.floor((usableH + gutterMm) / (cardHmm + gutterMm)));
      cardsPerSheet = cols * rows;
    }
  }

  var parsedRows = parseTableRows(values.data);
  if (!parsedRows.length) {
    parsedRows = [
      { title: kind === 'coupon' ? 'Save 15% on your next visit' : kind === 'tile' ? 'Harbour Shire Studio' : 'Harbour Roast Beans 1 kg', fields: [{ label: kind === 'coupon' ? 'Code' : 'Price', value: kind === 'coupon' ? 'HARBOUR15' : '$24.50' }, { label: 'Detail', value: 'Lolly Demo sample card' }] }
    ];
  }

  // Verify every row's text can fit inside the card trim at minTextPx.
  var cardPadPx = Math.max(6, Math.min(cardWpx, cardHpx) * 0.08);
  var innerW = Math.max(1, cardWpx - cardPadPx * 2);
  var innerH = Math.max(1, cardHpx - cardPadPx * 2);
  if (!refused) {
    var charsPerLine = Math.max(1, Math.floor(innerW / (minTextPx * 0.56)));
    var maxLines = Math.max(1, Math.floor(innerH / (minTextPx * 1.25)));
    for (var ri = 0; ri < parsedRows.length; ri++) {
      var r = parsedRows[ri];
      var totalLines = Math.max(1, Math.ceil((r.title.length || 1) / charsPerLine));
      for (var fi = 0; fi < r.fields.length; fi++) {
        totalLines += Math.max(1, Math.ceil((r.fields[fi].label.length + r.fields[fi].value.length + 2) / charsPerLine));
      }
      if (totalLines > maxLines) {
        refused = true;
        refusalReason = 'Row ' + (ri + 1) + ' cannot fit inside the ' + cardWmm + ' × ' + cardHmm + ' mm trim at the ' + minTextPt + ' pt minimum text size. Choose a larger card size or shorten the row text.';
        break;
      }
    }
  }

  if (refused) {
    notices.cardSize = { tone: 'error', text: refusalReason };
  }
  _lastRefusal = refusalReason;

  var nupCards = [];
  if (isNupSheet && !refused && cardsPerSheet > 0) {
    var gridWpx = cols * cardWpx + (cols - 1) * gutterMm * PX_PER_MM;
    var gridHpx = rows * cardHpx + (rows - 1) * gutterMm * PX_PER_MM;
    var offsetX = (sheetWpx - gridWpx) / 2;
    var offsetY = (sheetHpx - gridHpx) / 2;
    var markLen = 4 * PX_PER_MM;
    var count = Math.min(cardsPerSheet, Math.max(1, parsedRows.length));
    for (var idx = 0; idx < count; idx++) {
      var col = idx % cols;
      var rowIdx = Math.floor(idx / cols);
      var x = offsetX + col * (cardWpx + gutterMm * PX_PER_MM);
      var y = offsetY + rowIdx * (cardHpx + gutterMm * PX_PER_MM);
      var item = parsedRows[idx];
      nupCards.push({
        x: round2(x),
        y: round2(y),
        w: round2(cardWpx),
        h: round2(cardHpx),
        markLen: round2(markLen),
        title: item.title,
        fields: item.fields
      });
    }
  }

  var metrics = {
    kind: kind,
    shapeClass: cardShape,
    cardWidthMm: round2(cardWmm),
    cardHeightMm: round2(cardHmm),
    sheetWidthMm: round2(sheetWmm),
    sheetHeightMm: round2(sheetHmm),
    gutterMm: gutterMm,
    cropMarks: cropMarks,
    isNupSheet: isNupSheet,
    cols: cols,
    rows: rows,
    cardsPerSheet: cardsPerSheet,
    minTextPx: minTextPx,
    refused: refused,
    refusalReason: refusalReason
  };

  return {
    kind: kind,
    isBattlecard: false,
    isTicket: kind === 'ticket',
    isCoupon: kind === 'coupon',
    isTile: kind === 'tile',
    isNupSheet: isNupSheet,
    cropMarks: cropMarks,
    shapeClass: cardShape,
    sheetWpx: round2(sheetWpx),
    sheetHpx: round2(sheetHpx),
    cardWpx: round2(cardWpx),
    cardHpx: round2(cardHpx),
    cardPadPx: round2(cardPadPx),
    minTextPx: minTextPx,
    nupCards: nupCards,
    singleCard: parsedRows[0] || { title: '', fields: [] },
    refused: refused,
    refusalReason: refusalReason,
    cardsMetricsJson: JSON.stringify(metrics),
    inputNotices: notices
  };
}

var CARD_STYLES = ['classic', 'executive', 'sanctuary', 'tactical', 'bold', 'editorial'];

async function onInit({ model, canvasSize }) {
  var values = Object.fromEntries(model.map(function (i) { return [i.id, i.value]; }));
  var style = CARD_STYLES.indexOf(values.style) !== -1 ? values.style : 'classic';
  var palette = await toolSurface(values, { background: "bg" }, model);
  var layout = computeCardsLayout(values, palette, canvasSize);
  return Object.assign({}, palette, layout, { style: style });
}
async function onInput(ctx) { return onInit(ctx); }
function beforeExport() {
  if (_lastRefusal) throw new Error(_lastRefusal);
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
