/**
 * Signage (wayfinding-signage) - hooks.
 *
 * Computes layout, shape class, reading-distance floor, text wrapping and
 * overflow refusal from ctx.canvasSize and compiled TOOL_RULES.
 *
 * No imports, no DOM globals; runs identically in-realm and in a Worker.
 */

// === lolly:rules - generated from community/wayfinding-signage/rules.json; edit rules.json and run node scripts/compile-tool-rules.ts ===
var TOOL_RULES = {
  "version": 1,
  "uses": [
    "reading-distance",
    "sign-sizes",
    "shape-classes",
    "sign-classes"
  ],
  "shared": {
    "reading-distance": {
      "version": 1,
      "description": "Smallest text height by reading distance. Print sizes hold physical millimetres; screen sizes hold CSS pixels. The metres ratio stays empty until a published standard is cited.",
      "classes": [
        {
          "id": "desk",
          "label": "At a desk",
          "distanceM": 1,
          "minTextMm": 4,
          "minScreenPx": 16
        },
        {
          "id": "room",
          "label": "Across a room",
          "distanceM": 4,
          "minTextMm": 12,
          "minScreenPx": 28
        },
        {
          "id": "hall",
          "label": "Across a hall",
          "distanceM": 10,
          "minTextMm": 25,
          "minScreenPx": 48
        }
      ],
      "metres": {
        "ratio": null,
        "source": null
      }
    },
    "sign-sizes": {
      "version": 1,
      "description": "Standard sign sizes for print and screen.",
      "sizes": [
        {
          "id": "a4",
          "label": "A4 portrait · 210 × 297 mm",
          "width": 210,
          "height": 297,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "a3",
          "label": "A3 portrait · 297 × 420 mm",
          "width": 297,
          "height": 420,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "a2",
          "label": "A2 portrait · 420 × 594 mm",
          "width": 420,
          "height": 594,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "a1",
          "label": "A1 portrait · 594 × 841 mm",
          "width": 594,
          "height": 841,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "a3land",
          "label": "A3 landscape · 420 × 297 mm",
          "width": 420,
          "height": 297,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "a2land",
          "label": "A2 landscape · 594 × 420 mm",
          "width": 594,
          "height": 420,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "18x24in",
          "label": "18 × 24 in poster · 457 × 610 mm",
          "width": 457.2,
          "height": 609.6,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "24x36in",
          "label": "24 × 36 in poster · 610 × 914 mm",
          "width": 609.6,
          "height": 914.4,
          "unit": "mm",
          "medium": "print",
          "category": "paper"
        },
        {
          "id": "hanging",
          "label": "Hanging sign · 1800 × 600 mm",
          "width": 1800,
          "height": 600,
          "unit": "mm",
          "medium": "print",
          "category": "hanging"
        },
        {
          "id": "a-frame",
          "label": "A-frame · 600 × 900 mm",
          "width": 600,
          "height": 900,
          "unit": "mm",
          "medium": "print",
          "category": "a-frame"
        },
        {
          "id": "pull-up",
          "label": "Pull-up banner · 850 × 2000 mm",
          "width": 850,
          "height": 2000,
          "unit": "mm",
          "medium": "print",
          "category": "pull-up"
        },
        {
          "id": "board",
          "label": "Board · 1200 × 800 mm",
          "width": 1200,
          "height": 800,
          "unit": "mm",
          "medium": "print",
          "category": "board"
        },
        {
          "id": "screen-16x9",
          "label": "Screen 16:9 · 1920 × 1080 px",
          "width": 1920,
          "height": 1080,
          "unit": "px",
          "medium": "screen",
          "category": "screen"
        },
        {
          "id": "screen-portrait",
          "label": "Screen portrait · 1080 × 1920 px",
          "width": 1080,
          "height": 1920,
          "unit": "px",
          "medium": "screen",
          "category": "screen"
        }
      ]
    },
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
    },
    "sign-classes": {
      "version": 1,
      "source": "ISO 3864-1 geometric shapes and safety colours",
      "disclaimer": "Supplies frame shape and class colour only. Organisations supply their own approved symbols and wording; Lolly checks no safety standard.",
      "classes": [
        {
          "id": "warning",
          "label": "Warning (yellow triangle)",
          "shape": "triangle",
          "fill": "#f5c400",
          "ink": "#111111",
          "border": "#111111"
        },
        {
          "id": "mandatory",
          "label": "Mandatory action (blue circle)",
          "shape": "circle",
          "fill": "#005eb8",
          "ink": "#ffffff",
          "border": "#005eb8"
        },
        {
          "id": "prohibition",
          "label": "Prohibition (red ring)",
          "shape": "ring-slash",
          "fill": "#ffffff",
          "ink": "#111111",
          "border": "#d91e18"
        },
        {
          "id": "safe-condition",
          "label": "Safe condition (green square)",
          "shape": "square",
          "fill": "#007a3d",
          "ink": "#ffffff",
          "border": "#007a3d"
        },
        {
          "id": "fire",
          "label": "Fire equipment (red square)",
          "shape": "square",
          "fill": "#d91e18",
          "ink": "#ffffff",
          "border": "#d91e18"
        }
      ]
    }
  },
  "kinds": {
    "direction": {
      "order": [
        "header",
        "heading",
        "directions"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "two-column",
        "banner": "single-row"
      },
      "holds": {
        "label": "reading-distance",
        "heading": "reading-distance"
      },
      "overflow": {
        "label": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "notice": {
      "order": [
        "header",
        "heading",
        "body",
        "contact"
      ],
      "shapes": {
        "tall": "heading-over-body",
        "square": "heading-over-body",
        "wide": "heading-beside-body",
        "banner": "heading-beside-body"
      },
      "holds": {
        "body": "reading-distance",
        "contact": "reading-distance"
      },
      "overflow": {
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "body": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "contact": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "hours": {
      "order": [
        "header",
        "heading",
        "hours",
        "contact"
      ],
      "shapes": {
        "tall": "heading-over-facts",
        "square": "heading-over-facts",
        "wide": "heading-beside-facts",
        "banner": "heading-beside-facts"
      },
      "holds": {
        "hours": "reading-distance",
        "contact": "reading-distance"
      },
      "overflow": {
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "hours": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "contact": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "room": {
      "order": [
        "header",
        "roomNumber",
        "heading",
        "roomDetail"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "number-beside-name",
        "banner": "number-beside-name"
      },
      "holds": {
        "heading": "reading-distance",
        "roomDetail": "reading-distance"
      },
      "overflow": {
        "roomNumber": [
          "shrink",
          "refuse"
        ],
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "roomDetail": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "aisle": {
      "order": [
        "header",
        "aisleCode",
        "heading",
        "aisleItems"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "code-beside-items",
        "banner": "code-beside-items"
      },
      "holds": {
        "aisleItems": "reading-distance",
        "heading": "reading-distance"
      },
      "overflow": {
        "aisleCode": [
          "shrink",
          "refuse"
        ],
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "aisleItems": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "price": {
      "order": [
        "header",
        "item",
        "price",
        "unitPrice",
        "dates",
        "legal"
      ],
      "companions": [
        {
          "if": "priceDollars",
          "needs": [
            "validFrom",
            "validTo"
          ]
        }
      ],
      "shapes": {
        "tall": "item-over-price",
        "square": "item-over-price",
        "wide": "item-beside-price",
        "banner": "item-beside-price"
      },
      "holds": {
        "price": "reading-distance",
        "legal": {
          "minMm": null
        }
      },
      "overflow": {
        "item": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "price": [
          "shrink",
          "refuse"
        ],
        "legal": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "promotion": {
      "order": [
        "header",
        "promoTag",
        "promoHeadline",
        "promoDetail",
        "dates",
        "legal"
      ],
      "shapes": {
        "tall": "item-over-price",
        "square": "item-over-price",
        "wide": "item-beside-price",
        "banner": "item-beside-price"
      },
      "holds": {
        "promoHeadline": "reading-distance",
        "legal": {
          "minMm": null
        }
      },
      "overflow": {
        "promoHeadline": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "promoDetail": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "legal": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "funded-project": {
      "order": [
        "header",
        "projectTitle",
        "projectSummary",
        "projectCompletion",
        "cofunders"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "two-column",
        "banner": "two-column"
      },
      "tables": {
        "partner-presence": [
          {
            "when": {
              "shareAtLeast": 0.1
            },
            "show": "logo"
          },
          {
            "show": "name"
          }
        ]
      },
      "holds": {
        "projectTitle": "reading-distance",
        "projectSummary": "reading-distance"
      },
      "overflow": {
        "projectTitle": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "projectSummary": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "safety-notice": {
      "order": [
        "header",
        "safetyFrame",
        "heading",
        "safetyMessage",
        "contact"
      ],
      "shapes": {
        "tall": "symbol-over-message",
        "square": "symbol-over-message",
        "wide": "symbol-beside-message",
        "banner": "symbol-beside-message"
      },
      "holds": {
        "heading": "reading-distance",
        "safetyMessage": "reading-distance"
      },
      "overflow": {
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "safetyMessage": [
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
var MANIFEST_DEFAULT_W = 1240;
var MANIFEST_DEFAULT_H = 1754;
var _lastRefusal = '';
var _lastRuleBlock = '';
var _measureCache = Object.create(null);

var GLYPHS = {
  'up': '↑', 'up-right': '↗', 'right': '→', 'down-right': '↘',
  'down': '↓', 'down-left': '↙', 'left': '←', 'up-left': '↖'
};

function round2(n) {
  return Math.round(n * 100) / 100;
}

function toInputs(model) {
  var map = {};
  for (var i = 0; i < model.length; i++) map[model[i].id] = model[i].value;
  return map;
}

function findSizeSpec(sizeId) {
  var list = (TOOL_RULES.shared && TOOL_RULES.shared['sign-sizes'] && TOOL_RULES.shared['sign-sizes'].sizes) || [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === sizeId) return list[i];
  }
  return list[1] || list[0] || { id: 'a3', label: 'A3 portrait · 297 × 420 mm', width: 297, height: 420, unit: 'mm', medium: 'print', category: 'paper' };
}

function specToPx(spec) {
  if (spec.unit === 'mm') return { w: spec.width * PX_PER_MM, h: spec.height * PX_PER_MM };
  if (spec.unit === 'in') return { w: spec.width * 96, h: spec.height * 96 };
  return { w: spec.width, h: spec.height };
}

function resolveCanvas(sizeSpec, canvasSize) {
  var preset = specToPx(sizeSpec);
  var w = canvasSize ? Number(canvasSize.width) : 0;
  var h = canvasSize ? Number(canvasSize.height) : 0;
  var isManifestDefault = Math.abs(w - MANIFEST_DEFAULT_W) < 0.5 && Math.abs(h - MANIFEST_DEFAULT_H) < 0.5;
  if (w > 0 && h > 0 && !isManifestDefault) {
    return { w: w, h: h, fromCanvas: true };
  }
  return { w: preset.w, h: preset.h, fromCanvas: false };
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

function resolveReadingFloor(distanceId, distanceMetres, isDigitalDisplay) {
  var rd = (TOOL_RULES.shared && TOOL_RULES.shared['reading-distance']) || {};
  var classes = Array.isArray(rd.classes) ? rd.classes : [
    { id: 'desk', distanceM: 1, minTextMm: 4, minScreenPx: 16 },
    { id: 'room', distanceM: 4, minTextMm: 12, minScreenPx: 28 },
    { id: 'hall', distanceM: 10, minTextMm: 25, minScreenPx: 48 }
  ];
  var byId = {};
  for (var i = 0; i < classes.length; i++) byId[classes[i].id] = classes[i];

  if (distanceId !== 'custom') {
    var chosen = byId[distanceId] || byId.room || classes[0];
    if (isDigitalDisplay) {
      return { minTextMm: null, minTextPx: chosen.minScreenPx, distanceLabel: chosen.label || chosen.id };
    }
    return { minTextMm: chosen.minTextMm, minTextPx: chosen.minTextMm * PX_PER_MM, distanceLabel: chosen.label || chosen.id };
  }

  var m = Number(distanceMetres);
  if (!(m > 0)) m = 4;
  if (isDigitalDisplay) {
    var nearest = classes[0];
    var bestDiff = Math.abs(m - nearest.distanceM);
    for (var j = 1; j < classes.length; j++) {
      var diff = Math.abs(m - classes[j].distanceM);
      if (diff < bestDiff) { bestDiff = diff; nearest = classes[j]; }
    }
    return { minTextMm: null, minTextPx: nearest.minScreenPx, distanceLabel: m + ' m' };
  }

  var ratio = rd.metres && typeof rd.metres.ratio === 'number' && rd.metres.ratio > 0 ? rd.metres.ratio : null;
  var mm;
  if (ratio !== null) {
    mm = Math.max(4, m * ratio);
  } else {
    // No published standard ratio is cited yet; interpolate monotonically across the named classes.
    var desk = byId.desk || { distanceM: 1, minTextMm: 4 };
    var room = byId.room || { distanceM: 4, minTextMm: 12 };
    var hall = byId.hall || { distanceM: 10, minTextMm: 25 };
    if (m <= desk.distanceM) mm = desk.minTextMm;
    else if (m <= room.distanceM) mm = desk.minTextMm + (m - desk.distanceM) * ((room.minTextMm - desk.minTextMm) / (room.distanceM - desk.distanceM));
    else mm = room.minTextMm + (m - room.distanceM) * ((hall.minTextMm - room.minTextMm) / (hall.distanceM - room.distanceM));
  }
  return { minTextMm: round2(mm), minTextPx: mm * PX_PER_MM, distanceLabel: m + ' m' };
}

function nextLargerSizeLabel(canvasW, canvasH, isDigitalDisplay) {
  var list = (TOOL_RULES.shared && TOOL_RULES.shared['sign-sizes'] && TOOL_RULES.shared['sign-sizes'].sizes) || [];
  var area = canvasW * canvasH;
  var best = null;
  var bestArea = Infinity;
  for (var i = 0; i < list.length; i++) {
    var s = list[i];
    if ((s.medium === 'screen') !== isDigitalDisplay) continue;
    var px = specToPx(s);
    var a = px.w * px.h;
    if (a > area * 1.05 && a < bestArea) {
      bestArea = a;
      best = s;
    }
  }
  return best ? best.label : '';
}

async function resolveBrandFont(weight) {
  if (typeof host === 'undefined' || !host || !host.text || typeof host.text.toPath !== 'function' || typeof host.text.fontUrl !== 'function') {
    return null;
  }
  var family = '';
  try {
    if (host.tokens && typeof host.tokens.resolve === 'function') {
      var tok = await host.tokens.resolve('{font.brand}');
      if (typeof tok === 'string') family = tok.split(',')[0].replace(/["']/g, '').trim();
      else if (Array.isArray(tok) && tok.length) family = String(tok[0]).replace(/["']/g, '').trim();
    }
  } catch (_) { /* Fallback below. */ }
  var candidates = family ? [family, 'Inter', 'SUSE', 'sans-serif'] : ['Inter', 'SUSE', 'sans-serif'];
  for (var i = 0; i < candidates.length; i++) {
    try {
      var resolved = await host.text.fontUrl(candidates[i], { weight: weight });
      if (resolved && resolved.url) return resolved;
    } catch (_) { /* Try next family. */ }
  }
  return null;
}

async function createMeasurer(weight) {
  var font = await resolveBrandFont(weight);
  var hasTextApi = Boolean(font && font.url && typeof host !== 'undefined' && host && host.text && typeof host.text.toPath === 'function');
  var unitCacheKey = hasTextApi ? (font.url + '|' + (font.variations ? font.variations.join(',') : '') + '|') : '';

  async function widthAt100(text) {
    if (!text) return 0;
    if (!hasTextApi) return text.length * 60;
    var key = unitCacheKey + text;
    if (typeof _measureCache[key] === 'number') return _measureCache[key];
    try {
      var res = await host.text.toPath({
        text: text,
        fontUrl: font.url,
        fontSize: 100,
        variations: font.variations
      });
      var adv = (res && typeof res.advanceWidth === 'number' && res.advanceWidth > 0) ? res.advanceWidth : text.length * 60;
      _measureCache[key] = adv;
      return adv;
    } catch (_) {
      return text.length * 60;
    }
  }

  return async function measureWidth(text, fontSizePx) {
    if (!text || !(fontSizePx > 0)) return 0;
    var w100 = await widthAt100(text);
    return w100 * (fontSizePx / 100);
  };
}

async function wrapTextLines(text, maxWidthPx, fontSizePx, measureWidth) {
  var paragraphs = String(text || '').split(/\r?\n/);
  var lines = [];
  var maxLineWidth = 0;
  var clippedWord = false;
  for (var p = 0; p < paragraphs.length; p++) {
    var para = paragraphs[p].trim();
    if (!para) continue;
    var words = para.split(/\s+/);
    var current = '';
    for (var i = 0; i < words.length; i++) {
      var word = words[i];
      var candidate = current ? (current + ' ' + word) : word;
      var w = await measureWidth(candidate, fontSizePx);
      if (w <= maxWidthPx + 0.5) {
        current = candidate;
        if (w > maxLineWidth) maxLineWidth = w;
      } else if (!current) {
        // Single word wider than box at this font size.
        clippedWord = true;
        lines.push(word);
        if (w > maxLineWidth) maxLineWidth = w;
      } else {
        var cw = await measureWidth(current, fontSizePx);
        if (cw > maxLineWidth) maxLineWidth = cw;
        lines.push(current);
        var ww = await measureWidth(word, fontSizePx);
        if (ww > maxWidthPx + 0.5) clippedWord = true;
        if (ww > maxLineWidth) maxLineWidth = ww;
        current = word;
      }
    }
    if (current) {
      var fw = await measureWidth(current, fontSizePx);
      if (fw > maxLineWidth) maxLineWidth = fw;
      lines.push(current);
    }
  }
  return { lines: lines, maxLineWidth: maxLineWidth, clippedWord: clippedWord };
}

async function fitTextBlock(text, maxWidthPx, maxHeightPx, idealPx, floorPx, lineHeight, measureWidth, allowWrap) {
  var clean = String(text || '').trim();
  if (!clean) return { fits: true, fontPx: 0, lines: [], usedHeight: 0 };
  if (!(maxWidthPx > 0) || !(maxHeightPx > 0)) return { fits: false, fontPx: floorPx, lines: [clean], usedHeight: floorPx * lineHeight };

  var startPx = Math.max(floorPx, idealPx);
  var lo = floorPx;
  var hi = startPx;

  async function trySize(sz) {
    if (!allowWrap) {
      var w = await measureWidth(clean, sz);
      var h = sz * lineHeight;
      return { fits: w <= maxWidthPx + 0.5 && h <= maxHeightPx + 0.5, fontPx: sz, lines: [clean], usedHeight: h };
    }
    var wrapped = await wrapTextLines(clean, maxWidthPx, sz, measureWidth);
    var totalH = wrapped.lines.length * sz * lineHeight;
    return {
      fits: !wrapped.clippedWord && totalH <= maxHeightPx + 0.5,
      fontPx: sz,
      lines: wrapped.lines,
      usedHeight: totalH
    };
  }

  var atIdeal = await trySize(hi);
  if (atIdeal.fits) return atIdeal;

  var atFloor = await trySize(lo);
  if (!atFloor.fits) return atFloor;

  var best = atFloor;
  for (var step = 0; step < 12; step++) {
    var mid = (lo + hi) / 2;
    var res = await trySize(mid);
    if (res.fits) {
      best = res;
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return best;
}

function buildRefusalMessage(kind, floor, nextSizeLabel) {
  var floorText = floor.minTextMm !== null ? (round2(floor.minTextMm) + ' mm') : (Math.round(floor.minTextPx) + ' px');
  var base = 'Content does not fit this ' + kind + ' sign without dropping below the ' + floorText + ' reading-distance floor.';
  if (nextSizeLabel) return base + ' Choose a larger sign such as ' + nextSizeLabel + ', shorten the text, or reduce the reading distance.';
  return base + ' Shorten the text or reduce the reading distance.';
}

async function readApprovedRules(filter) {
  if (typeof host === 'undefined' || !host || !host.tokens || typeof host.tokens.rules !== 'function') return [];
  try {
    var list = await host.tokens.rules(filter);
    return Array.isArray(list) ? list : [];
  } catch (_) {
    return [];
  }
}

function splitPriceText(raw) {
  var text = String(raw || '').trim();
  if (!text) return { currency: '', whole: '', cents: '' };
  var m = /^([^\d.,\s]*)\s*(\d[\d,\s]*)(?:\.(\d+))?(.*)$/.exec(text);
  if (!m) return { currency: '', whole: text, cents: '' };
  var tail = (m[4] || '').trim();
  return {
    currency: (m[1] || '').trim(),
    whole: (m[2] || '').trim() + (tail && !m[3] ? tail : ''),
    cents: m[3] ? ('.' + m[3] + tail) : ''
  };
}

function evaluateTableRow(rows, fact) {
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!row || typeof row !== 'object') continue;
    var when = row.when;
    if (!when || typeof when !== 'object') return row;
    var ok = true;
    if (typeof when.shareAtLeast === 'number' && !(fact.share >= when.shareAtLeast)) ok = false;
    if (typeof when.shareBelow === 'number' && !(fact.share < when.shareBelow)) ok = false;
    if (ok) return row;
  }
  return null;
}

function findSafetyClass(id) {
  var list = (TOOL_RULES.shared && TOOL_RULES.shared['sign-classes'] && TOOL_RULES.shared['sign-classes'].classes) || [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) return list[i];
  }
  return list[0] || { id: 'warning', label: 'Warning', shape: 'triangle', fill: '#f5c400', ink: '#111111', border: '#111111' };
}

async function computeSign(inputs, palette, canvasSize) {
  var kindKeys = (TOOL_RULES.kinds && Object.keys(TOOL_RULES.kinds)) || ['direction', 'notice', 'hours', 'room', 'aisle'];
  var kind = (typeof inputs.kind === 'string' && kindKeys.indexOf(inputs.kind) !== -1) ? inputs.kind : 'direction';
  var kindRule = (TOOL_RULES.kinds && TOOL_RULES.kinds[kind]) || {};

  var sizeSpec = findSizeSpec(inputs.size);
  var isDigitalDisplay = sizeSpec.medium === 'screen';
  var isCompliance = kind === 'safety-notice' || kind === 'funded-project';
  var styledLooks = ['signal', 'orbit', 'sanctuary', 'atelier', 'transit', 'kiosk', 'waymark'];
  var lookChoice = (typeof inputs.signLook === 'string' && styledLooks.indexOf(inputs.signLook) !== -1) ? inputs.signLook : 'classic';
  var decorated = !isCompliance && lookChoice !== 'classic';
  var signal = decorated && lookChoice === 'signal';
  var isSanctuary = decorated && lookChoice === 'sanctuary';
  var isAtelier = decorated && lookChoice === 'atelier';
  var isTransit = decorated && lookChoice === 'transit';
  var isKiosk = decorated && lookChoice === 'kiosk';
  var isWaymark = decorated && lookChoice === 'waymark';

  var allowedLayouts = ['list', 'grid', 'directory', 'hero'];
  var layoutMode = (typeof inputs.layout === 'string' && allowedLayouts.indexOf(inputs.layout) !== -1) ? inputs.layout : 'list';
  var isDirectoryLayout = kind === 'direction' && layoutMode === 'directory';
  var isHeroLayout = kind === 'direction' && layoutMode === 'hero';

  var allowedCorners = ['brand', 'sharp', 'soft', 'pill'];
  var rawCorner = (typeof inputs.cornerStyle === 'string' && allowedCorners.indexOf(inputs.cornerStyle) !== -1) ? inputs.cornerStyle : 'brand';
  var cornerStyleOut = isCompliance ? 'brand' : rawCorner;

  var allowedMotions = ['steady', 'glide', 'pulse', 'beacon', 'cascade'];
  var rawMotion = (typeof inputs.motionStyle === 'string' && allowedMotions.indexOf(inputs.motionStyle) !== -1) ? inputs.motionStyle : 'steady';

  var canvas = resolveCanvas(sizeSpec, canvasSize);
  var canvasW = canvas.w;
  var canvasH = canvas.h;
  var aspect = canvasW / canvasH;
  var shapeClass = pickShapeClass(aspect);
  var shapeLayout = (kindRule.shapes && kindRule.shapes[shapeClass]) || 'stack';
  var orient = aspect > 1 ? 'landscape' : 'portrait';

  var floor = resolveReadingFloor(inputs.distance || 'room', inputs.distanceMetres, isDigitalDisplay);
  var minTextPx = floor.minTextPx;
  var minTextMm = floor.minTextMm;
  var weight = Number(inputs.textWeight) || 600;
  var measureWidth = await createMeasurer(weight);

  var densityScale = Number(palette.surfaceSpacing) || 1;
  var minDim = Math.min(canvasW, canvasH);
  var lookPadBoost = isSanctuary ? 1.18 : isTransit ? 1.12 : 1;
  var padX = Math.max(16, Math.round(minDim * 0.06 * densityScale * lookPadBoost));
  var padY = Math.max(16, Math.round(minDim * 0.055 * densityScale * lookPadBoost));
  var atelierRailW = isAtelier ? Math.max(8, Math.round(minDim * 0.018)) : 0;
  var waymarkStripeW = isWaymark ? Math.max(6, Math.round(minDim * 0.012)) : 0;
  var accentBarH = Math.max(6, Math.round(minDim * (isSanctuary ? 0.008 : isAtelier ? 0.010 : isTransit ? 0.032 : 0.022)));
  var gapPx = Math.max(8, Math.round(minDim * 0.024 * densityScale));
  var innerW = Math.max(1, canvasW - padX * 2 - atelierRailW - waymarkStripeW);
  var innerH = Math.max(1, canvasH - accentBarH - padY * 2);

  var eventName = typeof inputs.eventName === 'string' ? inputs.eventName.trim() : '';
  var heading = typeof inputs.heading === 'string' ? inputs.heading.trim() : '';
  var hasLogo = Boolean(inputs.eventLogo);
  var hasHeader = hasLogo || Boolean(eventName);

  var usedTop = 0;
  var eventPx = 0;
  var logoMaxH = 0;
  if (hasHeader) {
    logoMaxH = hasLogo ? Math.max(24, Math.round(minDim * (orient === 'landscape' ? 0.12 : 0.10))) : 0;
    if (eventName) {
      var eventFit = await fitTextBlock(eventName, innerW, Math.max(minTextPx * 1.4, minDim * 0.08), Math.max(minTextPx, minDim * 0.032), minTextPx, 1.2, measureWidth, true);
      eventPx = eventFit.fontPx;
      usedTop += Math.max(logoMaxH, eventFit.usedHeight) + gapPx;
    } else {
      usedTop += logoMaxH + gapPx;
    }
  }

  var accent = (typeof inputs.accent === 'string' && inputs.accent.trim()) ? inputs.accent.trim() : palette.surfaceAccent;
  var refused = false;
  var textSizesPx = {};
  if (eventPx > 0) textSizesPx.eventName = round2(eventPx);

  var headingPx = 0;
  var labelPx = 0;
  var arrowPx = 0;
  var heroLabelPx = 0;
  var heroArrowPx = 0;
  var secondaryRowCount = 0;
  var secondaryColumns = 1;
  var isHeroActive = false;
  var bodyPx = 0;
  var contactPx = 0;
  var codePx = 0;
  var detailPx = 0;
  var pricePx = 0;
  var legalPx = 0;
  var safetyFramePx = Math.max(48, Math.round(minDim * 0.16));

  var directionsOut = [];
  var directionColumns = 1;
  var bodyLines = [];
  var hoursOut = [];
  var contactText = '';
  var roomNumberText = '';
  var roomDetailLines = [];
  var aisleCodeText = '';
  var aisleItemsOut = [];
  var priceItemText = '';
  var priceParts = { currency: '', whole: '', cents: '' };
  var unitPriceText = '';
  var datesText = '';
  var legalText = '';
  var promoTagText = '';
  var promoHeadlineText = '';
  var promoDetailLines = [];
  var projectTitleText = '';
  var projectSummaryLines = [];
  var projectCompletionText = '';
  var cofundersOut = [];
  var safetyClassObj = findSafetyClass(inputs.safetyClass || 'warning');
  var safetyHeadingText = '';
  var safetyMessageLines = [];
  var ruleBlocked = false;
  var ruleBlockReason = '';
  var extraNotices = {};

  var isSplit = (shapeClass === 'wide' || shapeClass === 'banner') && kind !== 'direction';
  var leftColW = isSplit ? Math.floor((innerW - gapPx * 1.5) * 0.38) : innerW;
  var rightColW = isSplit ? Math.floor(innerW - leftColW - gapPx * 1.5) : innerW;
  var contentAvailH = Math.max(1, innerH - usedTop);

  var rowPadReserve = signal ? gapPx * 2
    : isTransit ? gapPx * 2.2
    : isKiosk ? gapPx * 2.0
    : isWaymark ? gapPx * 1.8
    : isSanctuary ? gapPx * 1.2
    : isAtelier ? gapPx * 1.1
    : 0;
  var wantsRowIndex = isAtelier || isKiosk || isDirectoryLayout;
  var showRowIndex = wantsRowIndex;

  if (kind === 'direction') {
    if (heading) {
      var headMaxH = Math.max(minTextPx * 1.3, contentAvailH * 0.24);
      var headFit = await fitTextBlock(heading, innerW, headMaxH, Math.max(minTextPx, minDim * 0.085), minTextPx, 1.12, measureWidth, true);
      if (!headFit.fits) refused = true;
      headingPx = headFit.fontPx;
      textSizesPx.heading = round2(headingPx);
      usedTop += headFit.usedHeight + gapPx;
    }
    var listH = Math.max(1, innerH - usedTop);
    var dirs = Array.isArray(inputs.directions) ? inputs.directions : [];
    function rowImage(d) {
      return (d && d.image && typeof d.image === 'object' && typeof d.image.url === 'string') ? d.image : null;
    }
    directionsOut = dirs
      .map(function (d, idx) { return { d: d, i: idx }; })
      .filter(function (x) {
        var d = x.d;
        if (!d) return false;
        var hasLabel = typeof d.label === 'string' && d.label.trim();
        return hasLabel || rowImage(d);
      })
      .map(function (x, outIdx) {
        var d = x.d;
        var key = (typeof d.arrow === 'string' && GLYPHS[d.arrow]) ? d.arrow : 'right';
        var c = (typeof d.color === 'string' && d.color.trim()) ? d.color.trim() : accent;
        var label = (typeof d.label === 'string') ? d.label.trim() : '';
        var img = rowImage(d);
        var marker = surfaceHex(c, palette.surfaceAccent);
        var markerInk = surfaceInk(marker, [palette.surfaceOnAccent, palette.surfaceInk, palette.surfacePaper]);
        if (surfaceContrast(markerInk, marker) < 4.5) {
          marker = palette.surfaceInk;
          markerInk = palette.surfacePaper;
        }
        return {
          label: label,
          imageUrl: img ? img.url : '',
          imageAlt: label || (img && img.meta && img.meta.name) || 'Destination',
          glyph: GLYPHS[key],
          angle: ['right','down-right','down','down-left','left','up-left','up','up-right'].indexOf(key) * 45,
          hasMarker: decorated,
          showIndex: showRowIndex,
          indexLabel: String(outIdx + 1).padStart(2, '0'),
          rowIndex: outIdx,
          isHero: false,
          side: (d.side === 'right') ? 'right' : 'left',
          accent: c,
          marker: marker,
          markerInk: markerInk,
          bi: x.i
        };
      });

    var count = directionsOut.length;
    if (count > 0) {
      if (shapeLayout === 'single-row') {
        directionColumns = count;
      } else if (isHeroLayout) {
        isHeroActive = true;
        directionsOut[0].isHero = true;
        var secCount = count - 1;
        secondaryColumns = (secCount >= 2 && (shapeClass === 'wide' || shapeClass === 'square')) ? 2 : 1;
        directionColumns = secondaryColumns;
        secondaryRowCount = secCount > 0 ? Math.ceil(secCount / secondaryColumns) : 0;
      } else if (isDirectoryLayout) {
        directionColumns = 1;
      } else if (layoutMode === 'grid' || (shapeLayout === 'two-column' && count > 2)) {
        directionColumns = 2;
      } else {
        directionColumns = 1;
      }

      // Preserve horizontal label room on narrow multi-column grids and banners.
      showRowIndex = wantsRowIndex && directionColumns === 1;
      for (var ri = 0; ri < directionsOut.length; ri++) {
        directionsOut[ri].showIndex = showRowIndex || (wantsRowIndex && directionsOut[ri].isHero);
      }

      if (isHeroActive) {
        var totalGridRows = secondaryRowCount + 1;
        var hRowGap = totalGridRows > 1 ? Math.max(6, Math.round(gapPx * 0.6)) : 0;
        var heroUnits = secondaryRowCount > 0 ? 1.55 : 1;
        var unitTotal = heroUnits + secondaryRowCount;
        var availRowsH = Math.max(1, listH - hRowGap * (totalGridRows - 1));
        var heroCellH = availRowsH * (heroUnits / unitTotal);
        var secCellH = secondaryRowCount > 0 ? (availRowsH * (1 / unitTotal)) : heroCellH;
        var secColGap = secondaryColumns > 1 ? gapPx : 0;
        var secCellW = (innerW - secColGap * (secondaryColumns - 1)) / secondaryColumns;

        var secTextRows = directionsOut.slice(1).filter(function (r) { return !r.imageUrl && r.label; });
        var heroRow = directionsOut[0];

        if (secTextRows.length > 0) {
          async function secRowsFit(sz) {
            var arrowRes = sz * (decorated ? 1.6 : 1.35) + Math.max(8, sz * 0.35);
            var idxRes = showRowIndex ? (sz * 1.45) : 0;
            var textW = secCellW - arrowRes - rowPadReserve - idxRes;
            if (textW <= 0 || secCellH < sz * 1.15) return false;
            for (var r = 0; r < secTextRows.length; r++) {
              var wrapped = await wrapTextLines(secTextRows[r].label, textW, sz, measureWidth);
              if (wrapped.clippedWord) return false;
              if (wrapped.lines.length * sz * 1.15 > secCellH + 0.5) return false;
            }
            return true;
          }
          var sIdeal = Math.max(minTextPx, Math.min(secCellH * 0.44, minDim * 0.095));
          var sLo = minTextPx;
          var sHi = sIdeal;
          if (await secRowsFit(sHi)) labelPx = sHi;
          else if (!(await secRowsFit(sLo))) { labelPx = sLo; refused = true; }
          else {
            var sBest = sLo;
            for (var hsIdx = 0; hsIdx < 12; hsIdx++) {
              var sMid = (sLo + sHi) / 2;
              if (await secRowsFit(sMid)) { sBest = sMid; sLo = sMid; }
              else { sHi = sMid; }
            }
            labelPx = sBest;
          }
          arrowPx = decorated ? Math.min(secCellH * 0.78, labelPx * 1.55) : Math.min(secCellH * 0.70, labelPx * 1.4);
          textSizesPx.label = round2(labelPx);
        } else {
          labelPx = Math.max(minTextPx, minDim * 0.055);
          arrowPx = Math.min(secCellH * 0.65, minDim * 0.11);
        }

        if (!heroRow.imageUrl && heroRow.label) {
          async function heroFits(sz) {
            var arrowRes = sz * (decorated ? 1.65 : 1.38) + Math.max(10, sz * 0.35);
            var idxRes = wantsRowIndex ? (sz * 1.3) : 0;
            var textW = innerW - arrowRes - rowPadReserve - idxRes;
            if (textW <= 0 || heroCellH < sz * 1.12) return false;
            var wrapped = await wrapTextLines(heroRow.label, textW, sz, measureWidth);
            if (wrapped.clippedWord) return false;
            if (wrapped.lines.length * sz * 1.12 > heroCellH + 0.5) return false;
            return true;
          }
          var heroIdeal = Math.max(labelPx * 1.25, Math.min(heroCellH * 0.44, minDim * 0.135));
          var hrLo = minTextPx;
          var hrHi = Math.max(minTextPx, heroIdeal);
          if (await heroFits(hrHi)) heroLabelPx = hrHi;
          else if (!(await heroFits(hrLo))) { heroLabelPx = hrLo; refused = true; }
          else {
            var hrBest = hrLo;
            for (var hrIdx = 0; hrIdx < 12; hrIdx++) {
              var hrMid = (hrLo + hrHi) / 2;
              if (await heroFits(hrMid)) { hrBest = hrMid; hrLo = hrMid; }
              else { hrHi = hrMid; }
            }
            heroLabelPx = hrBest;
          }
          heroArrowPx = decorated ? Math.min(heroCellH * 0.78, heroLabelPx * 1.55) : Math.min(heroCellH * 0.70, heroLabelPx * 1.4);
          if (count === 1) {
            labelPx = heroLabelPx;
            arrowPx = heroArrowPx;
            textSizesPx.label = round2(labelPx);
          } else {
            // Keep secondary rows visually subordinate to the hero spotlight label.
            var maxSecLabelPx = Math.max(minTextPx, heroLabelPx * 0.85);
            if (labelPx > maxSecLabelPx) {
              labelPx = maxSecLabelPx;
              arrowPx = decorated ? Math.min(secCellH * 0.78, labelPx * 1.55) : Math.min(secCellH * 0.70, labelPx * 1.4);
              textSizesPx.label = round2(labelPx);
            }
            textSizesPx.heroLabel = round2(heroLabelPx);
          }
        } else {
          heroLabelPx = labelPx;
          heroArrowPx = Math.min(heroCellH * 0.70, minDim * 0.15);
        }
      } else {
        var rowCount = Math.ceil(count / directionColumns);
        var colGap = directionColumns > 1 ? gapPx : 0;
        var rowGap = rowCount > 1 ? Math.max(6, Math.round(gapPx * 0.5)) : 0;
        var cellW = (innerW - colGap * (directionColumns - 1)) / directionColumns;
        var cellH = (listH - rowGap * (rowCount - 1)) / rowCount;

        var idealLabelPx = Math.max(minTextPx, Math.min(cellH * 0.42, minDim * 0.11));
        var textRows = directionsOut.filter(function (r) { return !r.imageUrl && r.label; });

        if (textRows.length > 0) {
          async function allRowsFit(sz) {
            var arrowReserve = sz * (decorated ? 1.6 : 1.35) + Math.max(8, sz * 0.35);
            var idxReserve = showRowIndex ? (sz * 1.45) : 0;
            var textW = cellW - arrowReserve - rowPadReserve - idxReserve;
            if (shapeClass === 'banner') textW -= gapPx + 2;
            if (textW <= 0 || cellH < sz * 1.15) return false;
            for (var r = 0; r < textRows.length; r++) {
              var wrapped = await wrapTextLines(textRows[r].label, textW, sz, measureWidth);
              if (wrapped.clippedWord) return false;
              if (wrapped.lines.length * sz * 1.15 > cellH + 0.5) return false;
            }
            return true;
          }
          var lo = minTextPx;
          var hi = Math.max(minTextPx, idealLabelPx);
          if (await allRowsFit(hi)) {
            labelPx = hi;
          } else if (!(await allRowsFit(lo))) {
            labelPx = lo;
            refused = true;
          } else {
            var bestSz = lo;
            for (var s = 0; s < 12; s++) {
              var mid = (lo + hi) / 2;
              if (await allRowsFit(mid)) { bestSz = mid; lo = mid; }
              else { hi = mid; }
            }
            labelPx = bestSz;
          }
          arrowPx = decorated ? Math.min(cellH * 0.82, labelPx * 1.6) : Math.min(cellH * 0.72, labelPx * 1.45);
          textSizesPx.label = round2(labelPx);
        } else {
          arrowPx = Math.min(cellH * 0.65, minDim * 0.12);
        }
        heroLabelPx = labelPx;
        heroArrowPx = arrowPx;
      }
    }
  } else if (kind === 'notice') {
    var bodyText = typeof inputs.body === 'string' ? inputs.body.trim() : '';
    contactText = typeof inputs.contact === 'string' ? inputs.contact.trim() : '';
    var noticeHeading = heading || 'Notice';

    var contactReserve = 0;
    if (contactText) {
      var contactFit = await fitTextBlock(contactText, isSplit ? rightColW : innerW, Math.max(minTextPx * 2.5, contentAvailH * 0.18), Math.max(minTextPx, minDim * 0.036), minTextPx, 1.25, measureWidth, true);
      if (!contactFit.fits) refused = true;
      contactPx = contactFit.fontPx;
      textSizesPx.contact = round2(contactPx);
      contactReserve = contactFit.usedHeight + gapPx;
    }

    var headAvailW = isSplit ? leftColW : innerW;
    var headAvailH = isSplit ? contentAvailH : Math.max(minTextPx * 1.4, contentAvailH * 0.30);
    var headIdeal = Math.max(minTextPx * 1.2, minDim * (isSplit ? 0.08 : 0.095));
    var noticeHeadFit = await fitTextBlock(noticeHeading, headAvailW, headAvailH, headIdeal, minTextPx, 1.12, measureWidth, true);
    if (!noticeHeadFit.fits) refused = true;
    headingPx = noticeHeadFit.fontPx;
    textSizesPx.heading = round2(headingPx);

    var bodyAvailW = isSplit ? rightColW : innerW;
    var bodyAvailH = isSplit ? Math.max(1, contentAvailH - contactReserve) : Math.max(1, contentAvailH - noticeHeadFit.usedHeight - gapPx - contactReserve);
    var bodyIdeal = Math.max(minTextPx, Math.min(headingPx * 0.75, minDim * 0.055));
    var bodyFit = await fitTextBlock(bodyText, bodyAvailW, bodyAvailH, bodyIdeal, minTextPx, 1.3, measureWidth, true);
    if (!bodyFit.fits) refused = true;
    bodyPx = bodyFit.fontPx;
    bodyLines = bodyFit.lines;
    if (bodyPx > 0) textSizesPx.body = round2(bodyPx);
  } else if (kind === 'hours') {
    var rawHours = Array.isArray(inputs.hours) ? inputs.hours : [];
    hoursOut = rawHours
      .map(function (r, idx) {
        return {
          day: typeof (r && r.day) === 'string' ? r.day.trim() : '',
          time: typeof (r && r.time) === 'string' ? r.time.trim() : '',
          note: typeof (r && r.note) === 'string' ? r.note.trim() : '',
          bi: idx
        };
      })
      .filter(function (r) { return r.day || r.time || r.note; });

    contactText = typeof inputs.contact === 'string' ? inputs.contact.trim() : '';
    var hoursHeading = heading || 'Opening hours';

    var hContactReserve = 0;
    if (contactText) {
      var hContactFit = await fitTextBlock(contactText, isSplit ? rightColW : innerW, Math.max(minTextPx * 2.5, contentAvailH * 0.18), Math.max(minTextPx, minDim * 0.036), minTextPx, 1.25, measureWidth, true);
      if (!hContactFit.fits) refused = true;
      contactPx = hContactFit.fontPx;
      textSizesPx.contact = round2(contactPx);
      hContactReserve = hContactFit.usedHeight + gapPx;
    }

    var hHeadW = isSplit ? leftColW : innerW;
    var hHeadH = isSplit ? contentAvailH : Math.max(minTextPx * 1.4, contentAvailH * 0.26);
    var hHeadFit = await fitTextBlock(hoursHeading, hHeadW, hHeadH, Math.max(minTextPx * 1.2, minDim * 0.085), minTextPx, 1.12, measureWidth, true);
    if (!hHeadFit.fits) refused = true;
    headingPx = hHeadFit.fontPx;
    textSizesPx.heading = round2(headingPx);

    var tableW = isSplit ? rightColW : innerW;
    var tableH = isSplit ? Math.max(1, contentAvailH - hContactReserve) : Math.max(1, contentAvailH - hHeadFit.usedHeight - gapPx - hContactReserve);
    var hCount = hoursOut.length;
    if (hCount > 0) {
      var hRowGap = Math.max(6, Math.round(gapPx * 0.5));
      var hRowH = (tableH - hRowGap * (hCount - 1)) / hCount;
      var dayW = tableW * 0.48;
      var timeW = tableW * 0.48;

      async function hoursFitAt(sz) {
        for (var i = 0; i < hoursOut.length; i++) {
          var row = hoursOut[i];
          var dWrap = await wrapTextLines(row.day, dayW, sz, measureWidth);
          var tWrap = await wrapTextLines(row.time, timeW, sz, measureWidth);
          if (dWrap.clippedWord || tWrap.clippedWord) return false;
          var mainLines = Math.max(1, dWrap.lines.length, tWrap.lines.length);
          var noteH = 0;
          if (row.note) {
            var nWrap = await wrapTextLines(row.note, tableW, sz, measureWidth);
            if (nWrap.clippedWord) return false;
            noteH = nWrap.lines.length * sz * 1.2;
          }
          if (mainLines * sz * 1.2 + noteH > hRowH + 0.5) return false;
        }
        return true;
      }

      var hIdeal = Math.max(minTextPx, Math.min(hRowH * 0.45, minDim * 0.055));
      var hLo = minTextPx;
      var hHi = hIdeal;
      if (await hoursFitAt(hHi)) {
        bodyPx = hHi;
      } else if (!(await hoursFitAt(hLo))) {
        bodyPx = hLo;
        refused = true;
      } else {
        var hBest = hLo;
        for (var hs = 0; hs < 12; hs++) {
          var hMid = (hLo + hHi) / 2;
          if (await hoursFitAt(hMid)) { hBest = hMid; hLo = hMid; }
          else { hHi = hMid; }
        }
        bodyPx = hBest;
      }
      textSizesPx.hours = round2(bodyPx);
    }
  } else if (kind === 'room') {
    roomNumberText = typeof inputs.roomNumber === 'string' ? inputs.roomNumber.trim() : '';
    var roomName = heading || 'Meeting Room';
    var roomDetail = typeof inputs.roomDetail === 'string' ? inputs.roomDetail.trim() : '';

    var codeW = isSplit ? leftColW : innerW;
    var codeH = isSplit ? contentAvailH * 0.85 : contentAvailH * 0.42;
    if (roomNumberText) {
      var codeFit = await fitTextBlock(roomNumberText, codeW, codeH, Math.max(minTextPx * 1.5, minDim * 0.22), minTextPx, 1.05, measureWidth, false);
      if (!codeFit.fits) refused = true;
      codePx = codeFit.fontPx;
      textSizesPx.roomNumber = round2(codePx);
    }

    var nameW = isSplit ? rightColW : innerW;
    var remH = isSplit ? contentAvailH : Math.max(1, contentAvailH - (codePx ? codePx * 1.15 + gapPx : 0));
    var nameH = roomDetail ? remH * 0.62 : remH;
    var nameFit = await fitTextBlock(roomName, nameW, nameH, Math.max(minTextPx * 1.2, minDim * 0.10), minTextPx, 1.12, measureWidth, true);
    if (!nameFit.fits) refused = true;
    headingPx = nameFit.fontPx;
    textSizesPx.heading = round2(headingPx);

    if (roomDetail) {
      var detailH = Math.max(1, remH - nameFit.usedHeight - gapPx * 0.6);
      var detailFit = await fitTextBlock(roomDetail, nameW, detailH, Math.max(minTextPx, minDim * 0.048), minTextPx, 1.25, measureWidth, true);
      if (!detailFit.fits) refused = true;
      detailPx = detailFit.fontPx;
      roomDetailLines = detailFit.lines;
      textSizesPx.roomDetail = round2(detailPx);
    }
  } else if (kind === 'aisle') {
    aisleCodeText = typeof inputs.aisleCode === 'string' ? inputs.aisleCode.trim() : '';
    var rawItems = typeof inputs.aisleItems === 'string' ? inputs.aisleItems.split(/\r?\n/) : [];
    aisleItemsOut = rawItems.map(function (s) { return s.trim(); }).filter(Boolean);

    var aCodeW = isSplit ? leftColW : innerW;
    var aCodeH = isSplit ? contentAvailH * 0.65 : contentAvailH * 0.28;
    if (aisleCodeText) {
      var aCodeFit = await fitTextBlock(aisleCodeText, aCodeW, aCodeH, Math.max(minTextPx * 1.4, minDim * 0.16), minTextPx, 1.08, measureWidth, false);
      if (!aCodeFit.fits) refused = true;
      codePx = aCodeFit.fontPx;
      textSizesPx.aisleCode = round2(codePx);
    }

    var aRightW = isSplit ? rightColW : innerW;
    var aUsed = isSplit ? 0 : (codePx ? codePx * 1.15 + gapPx : 0);
    if (heading) {
      var aHeadW = isSplit ? leftColW : innerW;
      var aHeadH = isSplit ? Math.max(1, contentAvailH - (codePx ? codePx * 1.15 + gapPx : 0)) : Math.max(minTextPx * 1.3, contentAvailH * 0.20);
      var aHeadFit = await fitTextBlock(heading, aHeadW, aHeadH, Math.max(minTextPx * 1.1, minDim * 0.075), minTextPx, 1.15, measureWidth, true);
      if (!aHeadFit.fits) refused = true;
      headingPx = aHeadFit.fontPx;
      textSizesPx.heading = round2(headingPx);
      if (!isSplit) aUsed += aHeadFit.usedHeight + gapPx;
    }

    var itemsH = Math.max(1, contentAvailH - aUsed);
    if (aisleItemsOut.length > 0) {
      var iGap = Math.max(6, Math.round(gapPx * 0.45));
      var iRowH = (itemsH - iGap * (aisleItemsOut.length - 1)) / aisleItemsOut.length;

      async function itemsFitAt(sz) {
        for (var i = 0; i < aisleItemsOut.length; i++) {
          var wrapped = await wrapTextLines(aisleItemsOut[i], aRightW, sz, measureWidth);
          if (wrapped.clippedWord) return false;
          if (wrapped.lines.length * sz * 1.2 > iRowH + 0.5) return false;
        }
        return true;
      }

      var iIdeal = Math.max(minTextPx, Math.min(iRowH * 0.52, minDim * 0.072));
      var iLo = minTextPx;
      var iHi = iIdeal;
      if (await itemsFitAt(iHi)) {
        bodyPx = iHi;
      } else if (!(await itemsFitAt(iLo))) {
        bodyPx = iLo;
        refused = true;
      } else {
        var iBest = iLo;
        for (var is = 0; is < 12; is++) {
          var iMid = (iLo + iHi) / 2;
          if (await itemsFitAt(iMid)) { iBest = iMid; iLo = iMid; }
          else { iHi = iMid; }
        }
        bodyPx = iBest;
      }
      textSizesPx.aisleItems = round2(bodyPx);
    }
  } else if (kind === 'price') {
    priceItemText = typeof inputs.priceItem === 'string' && inputs.priceItem.trim() ? inputs.priceItem.trim() : (heading || 'Featured item');
    var rawPrice = typeof inputs.priceDollars === 'string' ? inputs.priceDollars.trim() : '';
    priceParts = splitPriceText(rawPrice);
    unitPriceText = typeof inputs.unitPrice === 'string' ? inputs.unitPrice.trim() : '';
    var validFrom = typeof inputs.validFrom === 'string' ? inputs.validFrom.trim() : '';
    var validTo = typeof inputs.validTo === 'string' ? inputs.validTo.trim() : '';
    if (validFrom && validTo) datesText = 'Valid ' + validFrom + ' to ' + validTo;
    else if (validFrom) datesText = 'Valid from ' + validFrom;
    else if (validTo) datesText = 'Valid until ' + validTo;
    legalText = typeof inputs.legalLine === 'string' ? inputs.legalLine.trim() : '';

    if (rawPrice && (!validFrom || !validTo)) {
      var priceRules = await readApprovedRules({ toolId: 'wayfinding-signage', mode: 'price' });
      var companionRequired = priceRules.some(function (r) {
        if (r.requirement !== 'required') return false;
        if (r.kind === 'companion') return true;
        return r.kind === 'tool-table' && r.parameters && r.parameters.table === 'companions';
      });
      var companionMsg = 'A price requires valid-from and valid-to dates.';
      var tone = companionRequired ? 'error' : 'warning';
      if (!validFrom) extraNotices.validFrom = { tone: tone, text: companionMsg };
      if (!validTo) extraNotices.validTo = { tone: tone, text: companionMsg };
      if (companionRequired) {
        ruleBlocked = true;
        ruleBlockReason = companionMsg;
      }
    }

    var pLeadW = isSplit ? leftColW : innerW;
    var pLeadH = isSplit ? contentAvailH : Math.max(minTextPx * 1.4, contentAvailH * 0.30);
    var itemFit = await fitTextBlock(priceItemText, pLeadW, pLeadH, Math.max(minTextPx * 1.2, minDim * 0.085), minTextPx, 1.12, measureWidth, true);
    if (!itemFit.fits) refused = true;
    headingPx = itemFit.fontPx;
    textSizesPx.item = round2(headingPx);

    var pMainW = isSplit ? rightColW : innerW;
    var pMainH = isSplit ? contentAvailH : Math.max(1, contentAvailH - itemFit.usedHeight - gapPx);
    var footerReserve = 0;
    if (legalText) {
      var legalFit = await fitTextBlock(legalText, pMainW, Math.max(minTextPx * 2.2, pMainH * 0.22), Math.max(minTextPx, minDim * 0.032), minTextPx, 1.25, measureWidth, true);
      if (!legalFit.fits) refused = true;
      legalPx = legalFit.fontPx;
      textSizesPx.legal = round2(legalPx);
      footerReserve += legalFit.usedHeight + gapPx * 0.5;
    }
    if (datesText) {
      var datesFit = await fitTextBlock(datesText, pMainW, Math.max(minTextPx * 1.8, pMainH * 0.16), Math.max(minTextPx, minDim * 0.036), minTextPx, 1.25, measureWidth, true);
      if (!datesFit.fits) refused = true;
      contactPx = datesFit.fontPx;
      textSizesPx.dates = round2(contactPx);
      footerReserve += datesFit.usedHeight + gapPx * 0.5;
    }
    if (unitPriceText) {
      var unitFit = await fitTextBlock(unitPriceText, pMainW, Math.max(minTextPx * 1.6, pMainH * 0.16), Math.max(minTextPx, minDim * 0.04), minTextPx, 1.25, measureWidth, true);
      if (!unitFit.fits) refused = true;
      detailPx = unitFit.fontPx;
      textSizesPx.unitPrice = round2(detailPx);
      footerReserve += unitFit.usedHeight + gapPx * 0.5;
    }
    if (rawPrice) {
      var priceAvailH = Math.max(1, pMainH - footerReserve);
      var priceFit = await fitTextBlock(rawPrice, pMainW, priceAvailH, Math.max(minTextPx * 1.6, minDim * 0.20), minTextPx, 1.05, measureWidth, false);
      if (!priceFit.fits) refused = true;
      pricePx = priceFit.fontPx;
      textSizesPx.price = round2(pricePx);
    }
  } else if (kind === 'promotion') {
    promoTagText = typeof inputs.promoTag === 'string' ? inputs.promoTag.trim() : '';
    promoHeadlineText = typeof inputs.promoHeadline === 'string' && inputs.promoHeadline.trim() ? inputs.promoHeadline.trim() : (heading || 'Special offer');
    var promoDetailRaw = typeof inputs.promoDetail === 'string' ? inputs.promoDetail.trim() : '';
    var pFrom = typeof inputs.validFrom === 'string' ? inputs.validFrom.trim() : '';
    var pTo = typeof inputs.validTo === 'string' ? inputs.validTo.trim() : '';
    if (pFrom && pTo) datesText = 'Valid ' + pFrom + ' to ' + pTo;
    else if (pFrom) datesText = 'Valid from ' + pFrom;
    else if (pTo) datesText = 'Valid until ' + pTo;
    legalText = typeof inputs.legalLine === 'string' ? inputs.legalLine.trim() : '';

    var prLeadW = isSplit ? leftColW : innerW;
    var prLeadH = isSplit ? contentAvailH : Math.max(minTextPx * 1.5, contentAvailH * 0.36);
    var tagReserve = 0;
    if (promoTagText) {
      var tagFit = await fitTextBlock(promoTagText, prLeadW, Math.max(minTextPx * 1.5, prLeadH * 0.28), Math.max(minTextPx, minDim * 0.038), minTextPx, 1.2, measureWidth, false);
      if (!tagFit.fits) refused = true;
      detailPx = tagFit.fontPx;
      textSizesPx.promoTag = round2(detailPx);
      tagReserve = tagFit.usedHeight + gapPx * 0.5;
    }
    var prHeadFit = await fitTextBlock(promoHeadlineText, prLeadW, Math.max(1, prLeadH - tagReserve), Math.max(minTextPx * 1.3, minDim * 0.095), minTextPx, 1.12, measureWidth, true);
    if (!prHeadFit.fits) refused = true;
    headingPx = prHeadFit.fontPx;
    textSizesPx.promoHeadline = round2(headingPx);

    var prMainW = isSplit ? rightColW : innerW;
    var prMainH = isSplit ? contentAvailH : Math.max(1, contentAvailH - prHeadFit.usedHeight - tagReserve - gapPx);
    var prFooter = 0;
    if (legalText) {
      var prLegalFit = await fitTextBlock(legalText, prMainW, Math.max(minTextPx * 2.2, prMainH * 0.24), Math.max(minTextPx, minDim * 0.032), minTextPx, 1.25, measureWidth, true);
      if (!prLegalFit.fits) refused = true;
      legalPx = prLegalFit.fontPx;
      textSizesPx.legal = round2(legalPx);
      prFooter += prLegalFit.usedHeight + gapPx * 0.5;
    }
    if (datesText) {
      var prDatesFit = await fitTextBlock(datesText, prMainW, Math.max(minTextPx * 1.8, prMainH * 0.18), Math.max(minTextPx, minDim * 0.036), minTextPx, 1.25, measureWidth, true);
      if (!prDatesFit.fits) refused = true;
      contactPx = prDatesFit.fontPx;
      textSizesPx.dates = round2(contactPx);
      prFooter += prDatesFit.usedHeight + gapPx * 0.5;
    }
    if (promoDetailRaw) {
      var prBodyFit = await fitTextBlock(promoDetailRaw, prMainW, Math.max(1, prMainH - prFooter), Math.max(minTextPx, minDim * 0.052), minTextPx, 1.3, measureWidth, true);
      if (!prBodyFit.fits) refused = true;
      bodyPx = prBodyFit.fontPx;
      promoDetailLines = prBodyFit.lines;
      textSizesPx.promoDetail = round2(bodyPx);
    }
  } else if (kind === 'funded-project') {
    projectTitleText = typeof inputs.projectTitle === 'string' && inputs.projectTitle.trim() ? inputs.projectTitle.trim() : (heading || 'Funded project');
    var summaryRaw = typeof inputs.projectSummary === 'string' ? inputs.projectSummary.trim() : '';
    projectCompletionText = typeof inputs.projectCompletion === 'string' ? inputs.projectCompletion.trim() : '';

    var tableRules = await readApprovedRules({ kind: 'tool-table', toolId: 'wayfinding-signage', mode: 'funded-project' });
    var presenceRows = (kindRule.tables && kindRule.tables['partner-presence']) || [
      { when: { shareAtLeast: 0.1 }, show: 'logo' },
      { show: 'name' }
    ];
    for (var tr = 0; tr < tableRules.length; tr++) {
      var params = tableRules[tr].parameters;
      if (params && params.table === 'partner-presence' && Array.isArray(params.rows)) {
        presenceRows = params.rows;
        break;
      }
    }
    for (var sr = 0; sr < tableRules.length; sr++) {
      var sp = tableRules[sr].parameters;
      if (tableRules[sr].requirement === 'required' && sp && sp.table === 'listed-sizes' && Array.isArray(sp.rows)) {
        var listed = sp.rows.some(function (row) {
          return row && (row.size === sizeSpec.id || (Number(row.widthMm) === sizeSpec.width && Number(row.heightMm) === sizeSpec.height));
        });
        if (!listed) {
          ruleBlocked = true;
          ruleBlockReason = 'This funded-project sign size is not in the design system listed-sizes table.';
          extraNotices.size = { tone: 'error', text: ruleBlockReason };
        }
      }
    }

    var rawCofunders = Array.isArray(inputs.cofunders) ? inputs.cofunders : [];
    cofundersOut = rawCofunders
      .filter(function (c) { return c && typeof c.name === 'string' && c.name.trim(); })
      .map(function (c) {
        var share = Number(c.share);
        if (!Number.isFinite(share)) share = 0;
        var matched = evaluateTableRow(presenceRows, { share: share });
        var display = (matched && matched.show === 'logo') ? 'logo' : 'name';
        var logoUrl = (display === 'logo' && c.logo && typeof c.logo === 'object' && typeof c.logo.url === 'string') ? c.logo.url : '';
        return {
          name: c.name.trim(),
          share: share,
          display: display,
          showLogo: display === 'logo',
          logoUrl: logoUrl
        };
      });

    var fpLeadW = isSplit ? leftColW : innerW;
    var fpLeadH = isSplit ? contentAvailH : Math.max(minTextPx * 1.5, contentAvailH * 0.34);
    var compReserve = 0;
    if (projectCompletionText) {
      var compFit = await fitTextBlock(projectCompletionText, fpLeadW, Math.max(minTextPx * 1.6, fpLeadH * 0.30), Math.max(minTextPx, minDim * 0.038), minTextPx, 1.25, measureWidth, true);
      if (!compFit.fits) refused = true;
      detailPx = compFit.fontPx;
      textSizesPx.projectCompletion = round2(detailPx);
      compReserve = compFit.usedHeight + gapPx * 0.5;
    }
    var fpHeadFit = await fitTextBlock(projectTitleText, fpLeadW, Math.max(1, fpLeadH - compReserve), Math.max(minTextPx * 1.2, minDim * 0.085), minTextPx, 1.12, measureWidth, true);
    if (!fpHeadFit.fits) refused = true;
    headingPx = fpHeadFit.fontPx;
    textSizesPx.projectTitle = round2(headingPx);

    var fpMainW = isSplit ? rightColW : innerW;
    var fpMainH = isSplit ? contentAvailH : Math.max(1, contentAvailH - fpHeadFit.usedHeight - compReserve - gapPx);
    var cofunderReserve = cofundersOut.length > 0 ? Math.max(minTextPx * 2.2, Math.min(fpMainH * 0.32, minDim * 0.14)) + gapPx : 0;
    if (cofundersOut.length > 0) {
      contactPx = Math.max(minTextPx, Math.min(minDim * 0.036, cofunderReserve * 0.35));
      textSizesPx.cofunders = round2(contactPx);
    }
    if (summaryRaw) {
      var fpSumFit = await fitTextBlock(summaryRaw, fpMainW, Math.max(1, fpMainH - cofunderReserve), Math.max(minTextPx, minDim * 0.05), minTextPx, 1.3, measureWidth, true);
      if (!fpSumFit.fits) refused = true;
      bodyPx = fpSumFit.fontPx;
      projectSummaryLines = fpSumFit.lines;
      textSizesPx.projectSummary = round2(bodyPx);
    }
  } else if (kind === 'safety-notice') {
    safetyHeadingText = heading || safetyClassObj.label.split(' (')[0];
    var safetyMsgRaw = typeof inputs.safetyMessage === 'string' ? inputs.safetyMessage.trim() : '';
    contactText = typeof inputs.contact === 'string' ? inputs.contact.trim() : '';
    safetyFramePx = Math.max(52, Math.round(minDim * (isSplit ? 0.22 : 0.18)));

    var snContactReserve = 0;
    if (contactText) {
      var snContactFit = await fitTextBlock(contactText, isSplit ? rightColW : innerW, Math.max(minTextPx * 2.2, contentAvailH * 0.18), Math.max(minTextPx, minDim * 0.036), minTextPx, 1.25, measureWidth, true);
      if (!snContactFit.fits) refused = true;
      contactPx = snContactFit.fontPx;
      textSizesPx.contact = round2(contactPx);
      snContactReserve = snContactFit.usedHeight + gapPx;
    }

    var snLeadW = isSplit ? leftColW : innerW;
    var snLeadH = isSplit ? Math.max(1, contentAvailH - safetyFramePx - gapPx) : Math.max(minTextPx * 1.4, contentAvailH * 0.24);
    var snHeadFit = await fitTextBlock(safetyHeadingText, snLeadW, snLeadH, Math.max(minTextPx * 1.2, minDim * 0.08), minTextPx, 1.12, measureWidth, true);
    if (!snHeadFit.fits) refused = true;
    headingPx = snHeadFit.fontPx;
    textSizesPx.heading = round2(headingPx);

    var snMainW = isSplit ? rightColW : innerW;
    var snMainH = isSplit ? Math.max(1, contentAvailH - snContactReserve) : Math.max(1, contentAvailH - safetyFramePx - snHeadFit.usedHeight - gapPx * 2 - snContactReserve);
    var snBodyFit = await fitTextBlock(safetyMsgRaw, snMainW, snMainH, Math.max(minTextPx, minDim * 0.055), minTextPx, 1.3, measureWidth, true);
    if (!snBodyFit.fits) refused = true;
    bodyPx = snBodyFit.fontPx;
    safetyMessageLines = snBodyFit.lines;
    if (bodyPx > 0) textSizesPx.safetyMessage = round2(bodyPx);
  }

  var nextSizeLabel = refused ? nextLargerSizeLabel(canvasW, canvasH, isDigitalDisplay) : '';
  var refusalReason = refused ? buildRefusalMessage(kind, floor, nextSizeLabel) : '';
  _lastRefusal = refusalReason;
  _lastRuleBlock = ruleBlockReason;

  var textSizesMm = {};
  if (!isDigitalDisplay) {
    var keys = Object.keys(textSizesPx);
    for (var k = 0; k < keys.length; k++) {
      textSizesMm[keys[k]] = round2(textSizesPx[keys[k]] / PX_PER_MM);
    }
  }

  var notices = Object.assign({}, palette.inputNotices || {}, extraNotices);
  if (refused) {
    notices.size = { tone: 'error', text: refusalReason };
  }

  var effectiveMotion = 'steady';
  if (isDigitalDisplay && !refused && !isCompliance) {
    if (rawMotion !== 'steady') effectiveMotion = rawMotion;
    else if (inputs.signMotion) effectiveMotion = 'glide';
  }
  var trimMotion = effectiveMotion !== 'steady';
  var motionMode = trimMotion ? effectiveMotion : '';
  var hasLookStyle = decorated && !refused && Boolean(lookChoice);
  var surfaceCard = hasLookStyle ? surfaceMix(palette.surfacePaper, palette.surfaceInk, 0.055) : '';
  var surfaceCardBorder = hasLookStyle ? surfaceMix(palette.surfacePaper, palette.surfaceInk, 0.16) : '';
  var surfaceAccentSoft = hasLookStyle ? surfaceMix(palette.surfacePaper, accent, 0.14) : '';
  var surfaceAccentEdge = hasLookStyle ? surfaceMix(palette.surfacePaper, accent, 0.35) : '';

  var metrics = {
    kind: kind,
    look: decorated && !refused ? lookChoice : 'classic',
    layout: layoutMode,
    cornerStyle: cornerStyleOut,
    motionMode: motionMode,
    shapeClass: shapeClass,
    shapeLayout: shapeLayout,
    medium: isDigitalDisplay ? 'screen' : 'print',
    canvasWidthPx: round2(canvasW),
    canvasHeightPx: round2(canvasH),
    minTextPx: round2(minTextPx),
    minTextMm: minTextMm,
    refused: refused,
    refusalReason: refusalReason,
    ruleBlocked: ruleBlocked,
    ruleBlockReason: ruleBlockReason,
    nextSizeLabel: nextSizeLabel,
    textSizesPx: textSizesPx,
    textSizesMm: textSizesMm,
    cofunders: cofundersOut.map(function (c) { return { name: c.name, share: c.share, display: c.display }; }),
    safetyClass: kind === 'safety-notice' ? { id: safetyClassObj.id, shape: safetyClassObj.shape, fill: safetyClassObj.fill } : null
  };

  return {
    kind: kind,
    trimLook: decorated && !refused ? lookChoice : '',
    trimMotion: trimMotion,
    motionMode: motionMode,
    cornerStyle: cornerStyleOut,
    hasCustomCorner: cornerStyleOut !== 'brand',
    layoutMode: layoutMode,
    isHeroLayout: isHeroActive,
    isDirectoryLayout: isDirectoryLayout,
    hasSecondaryRows: isHeroActive && secondaryRowCount > 0,
    secondaryRowCount: secondaryRowCount,
    atelierRailW: atelierRailW,
    waymarkStripeW: waymarkStripeW,
    surfaceCard: surfaceCard,
    surfaceCardBorder: surfaceCardBorder,
    surfaceAccentSoft: surfaceAccentSoft,
    surfaceAccentEdge: surfaceAccentEdge,
    isDirection: kind === 'direction',
    isNotice: kind === 'notice',
    isHours: kind === 'hours',
    isRoom: kind === 'room',
    isAisle: kind === 'aisle',
    isPrice: kind === 'price',
    isPromotion: kind === 'promotion',
    isFundedProject: kind === 'funded-project',
    isSafetyNotice: kind === 'safety-notice',
    shapeClass: shapeClass,
    shapeLayout: shapeLayout,
    orient: orient,
    aspW: round2(canvasW),
    aspH: round2(canvasH),
    trimLabel: sizeSpec.label,
    isSplitLayout: isSplit,
    directionColumns: directionColumns,
    padX: padX,
    padY: padY,
    accentBarH: accentBarH,
    gapPx: gapPx,
    logoMaxH: logoMaxH,
    hasHeader: hasHeader,
    eventPx: round2(eventPx || minTextPx),
    headingPx: round2(headingPx || minTextPx),
    labelPx: round2(labelPx || minTextPx),
    arrowPx: round2(arrowPx || minTextPx * 1.3),
    heroLabelPx: round2(heroLabelPx || labelPx || minTextPx),
    heroArrowPx: round2(heroArrowPx || arrowPx || minTextPx * 1.3),
    bodyPx: round2(bodyPx || minTextPx),
    contactPx: round2(contactPx || minTextPx),
    codePx: round2(codePx || minTextPx * 1.4),
    detailPx: round2(detailPx || minTextPx),
    pricePx: round2(pricePx || minTextPx * 1.6),
    legalPx: round2(legalPx || minTextPx),
    safetyFramePx: safetyFramePx,
    directionsOut: directionsOut,
    noticeHeading: heading || 'Notice',
    bodyLines: bodyLines,
    hoursHeading: heading || 'Opening hours',
    hoursOut: hoursOut,
    contactText: contactText,
    hasContact: Boolean(contactText),
    roomNumberText: roomNumberText,
    roomName: heading || 'Meeting Room',
    roomDetailLines: roomDetailLines,
    hasRoomDetail: roomDetailLines.length > 0,
    aisleCodeText: aisleCodeText,
    aisleItemsOut: aisleItemsOut,
    priceItemText: priceItemText,
    hasPriceAmount: Boolean(priceParts.whole),
    priceCurrency: priceParts.currency,
    priceWhole: priceParts.whole,
    priceCents: priceParts.cents,
    unitPriceText: unitPriceText,
    datesText: datesText,
    legalText: legalText,
    promoTagText: promoTagText,
    promoHeadlineText: promoHeadlineText,
    promoDetailLines: promoDetailLines,
    projectTitleText: projectTitleText,
    projectSummaryLines: projectSummaryLines,
    projectCompletionText: projectCompletionText,
    cofundersOut: cofundersOut,
    safetyClassId: kind === 'safety-notice' ? safetyClassObj.id : '',
    safetyShape: kind === 'safety-notice' ? safetyClassObj.shape : '',
    safetyFill: kind === 'safety-notice' ? safetyClassObj.fill : '',
    safetyBorder: kind === 'safety-notice' ? safetyClassObj.border : '',
    isSafetyTriangle: safetyClassObj.shape === 'triangle',
    isSafetyCircle: safetyClassObj.shape === 'circle',
    isSafetyRingSlash: safetyClassObj.shape === 'ring-slash',
    isSafetySquare: safetyClassObj.shape === 'square',
    safetyHeadingText: safetyHeadingText,
    safetyMessageLines: safetyMessageLines,
    refused: refused,
    refusalReason: refusalReason,
    nextSizeLabel: nextSizeLabel,
    minTextPx: round2(minTextPx),
    minTextMm: minTextMm === null ? '' : String(minTextMm),
    signMetricsJson: JSON.stringify(metrics),
    inputNotices: notices,
    ink: palette.surfaceInk,
    muted: palette.surfaceMuted,
    hairline: palette.surfaceEdge,
    bgStyle: (inputs.transparentBg === true) ? 'transparent' : palette.surfacePaper
  };
}

function onInit(ctx) { return surfaceRender(ctx.model, ctx.canvasSize); }
function onInput(ctx) { return surfaceRender(ctx.model, ctx.canvasSize); }
function beforeExport() {
  if (_lastRefusal) throw new Error(_lastRefusal);
  if (_lastRuleBlock) throw new Error(_lastRuleBlock);
}

async function surfaceRender(model, canvasSize) {
  var values = toInputs(model);
  var palette = await toolSurface(values, {}, model);
  var inputs = Object.assign({}, values, { background: palette.surfacePaper, accent: palette.surfaceAccent });
  var result = await computeSign(inputs, palette, canvasSize);
  return Object.assign({}, palette, result);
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
