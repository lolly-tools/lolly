/* global host */
/**
 * Card (community/card) - hooks.
 *
 * Responsive social, editorial, link and video title cards driven by
 * ctx.canvasSize and compiled TOOL_RULES across four shape classes
 * (tall, square, wide, banner). Holds logo minimum and clear space and
 * refuses text that cannot fit at the smallest type step.
 *
 * No imports, no DOM globals; runs identically in-realm and in a Worker.
 */

// === lolly:rules - generated from community/card/rules.json; edit rules.json and run node scripts/compile-tool-rules.ts ===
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
    "message": {
      "group": "editorial",
      "label": "Message",
      "order": [
        "header",
        "eyebrow",
        "heading",
        "subheading",
        "body",
        "image"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "split",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 18
        },
        "body": {
          "minPx": 14
        }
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
        ]
      }
    },
    "release": {
      "group": "editorial",
      "label": "Release",
      "order": [
        "header",
        "version",
        "eyebrow",
        "heading",
        "subheading",
        "body",
        "cta",
        "image"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "split",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 18
        },
        "body": {
          "minPx": 14
        }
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
        ]
      }
    },
    "speaker": {
      "group": "editorial",
      "label": "Speaker",
      "order": [
        "header",
        "image",
        "sourceAuthor",
        "jobTitle",
        "heading",
        "subheading"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "split",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 18
        },
        "sourceAuthor": {
          "minPx": 15
        }
      },
      "overflow": {
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "subheading": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "quote": {
      "group": "editorial",
      "label": "Quote",
      "order": [
        "header",
        "body",
        "heading",
        "sourceAuthor",
        "jobTitle",
        "image"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "split",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 18
        },
        "body": {
          "minPx": 15
        }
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
        ]
      }
    },
    "link": {
      "group": "editorial",
      "label": "Link",
      "order": [
        "header",
        "siteName",
        "url",
        "heading",
        "body",
        "image"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "split",
        "banner": "split"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 18
        },
        "body": {
          "minPx": 14
        }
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
        ]
      }
    },
    "title-card": {
      "group": "video",
      "label": "Title card",
      "order": [
        "header",
        "eyebrow",
        "heading",
        "subheading",
        "image"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "title-frame",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 20
        },
        "subheading": {
          "minPx": 14
        }
      },
      "overflow": {
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "subheading": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "lower-third": {
      "group": "video",
      "label": "Lower third",
      "order": [
        "header",
        "sourceAuthor",
        "jobTitle",
        "heading",
        "subheading"
      ],
      "shapes": {
        "tall": "lower-bar",
        "square": "lower-bar",
        "wide": "lower-bar",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 16
        },
        "sourceAuthor": {
          "minPx": 14
        }
      },
      "overflow": {
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "subheading": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "chapter": {
      "group": "video",
      "label": "Chapter",
      "order": [
        "header",
        "chapterNumber",
        "eyebrow",
        "heading",
        "subheading"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "chapter-split",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 18
        },
        "subheading": {
          "minPx": 14
        }
      },
      "overflow": {
        "heading": [
          "wrap",
          "shrink",
          "refuse"
        ],
        "subheading": [
          "wrap",
          "shrink",
          "refuse"
        ]
      }
    },
    "end-card": {
      "group": "video",
      "label": "End card",
      "order": [
        "header",
        "eyebrow",
        "heading",
        "subheading",
        "body",
        "cta",
        "url",
        "image"
      ],
      "shapes": {
        "tall": "stack",
        "square": "stack",
        "wide": "split",
        "banner": "strip"
      },
      "holds": {
        "logo": "brand-min-and-clear-space",
        "heading": {
          "minPx": 18
        },
        "body": {
          "minPx": 14
        }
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
        ]
      }
    }
  }
};
// === /lolly:rules ===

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

// === lolly:shared brand-logo-size - generated from community/_shared/brand-logo.js; edit there and run pnpm run sync:shared ===
// Compute a readable brand logo height from the canvas short side and the active
// design system's marks.default.minSize floor (or 24 px / 8 mm default floor, Plan 378 D6a).
async function resolveBrandLogoSize(choice, shortSide, unit) {
  var u = unit === 'mm' ? 'mm' : 'px';
  var shares = { small: 0.055, standard: 0.08, large: 0.115 };
  var share = shares[choice] || shares.standard;
  var floor = u === 'mm' ? 8 : 24;
  try {
    if (host && host.tokens && typeof host.tokens.snapshot === 'function') {
      var snap = await host.tokens.snapshot();
      var doc = snap && snap.document;
      var ext = doc && doc.$extensions && doc.$extensions['com.suse.lolly'];
      var minSize = ext && ext.marks && ext.marks.default && ext.marks.default.minSize;
      if (minSize && typeof minSize === 'object') {
        if (u === 'mm' && typeof minSize.mm === 'number' && minSize.mm > 0) floor = Math.max(floor, minSize.mm);
        else if (u === 'px') {
          if (typeof minSize.px === 'number' && minSize.px > 0) floor = Math.max(floor, minSize.px);
          else if (typeof minSize.mm === 'number' && minSize.mm > 0) floor = Math.max(floor, minSize.mm * 96 / 25.4);
        }
      }
    }
  } catch (_) { /* Fall back to the default floor when token metadata is unavailable. */ }
  var side = typeof shortSide === 'number' && isFinite(shortSide) && shortSide > 0 ? shortSide : (u === 'mm' ? 100 : 600);
  var value = Math.max(floor, Math.round(side * share * 10) / 10);
  return { value: value, floor: floor, unit: u, css: value + u };
}
// === /lolly:shared brand-logo-size ===

var SIZES = {
  'og-horizontal': { w: 1200, h: 630, label: 'Open Graph · 1200 × 630' },
  square: { w: 1080, h: 1080, label: 'Square · 1080 × 1080' },
  portrait: { w: 1080, h: 1350, label: 'Portrait · 1080 × 1350' },
  story: { w: 1080, h: 1920, label: 'Story · 1080 × 1920' },
  'twitter-summary': { w: 1200, h: 600, label: 'Summary card · 1200 × 600' },
  'hd-16x9': { w: 1920, h: 1080, label: 'Video 16:9 · 1920 × 1080' },
  banner: { w: 1500, h: 500, label: 'Banner · 1500 × 500' },
};

var DEFAULT_SIZE = 'og-horizontal';
var DEFAULT_KIND = 'message';
var CARD_STYLES = { classic: 1, sanctuary: 1, editorial: 1, contrast: 1, framed: 1, tinted: 1 };
var FIRST_LETTER = /[\p{L}\p{N}]/u;
var _lastRefusal = '';

function _str(v) {
  return String(v == null ? '' : v).trim();
}

function _clamp(v, lo, hi, dflt) {
  var n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(hi, Math.max(lo, n));
}

function _round2(n) {
  return Math.round(n * 100) / 100;
}

function hostDisplay(raw) {
  var s = _str(raw);
  if (!s) return '';
  s = s.replace(/^([a-z][a-z0-9+.\-]*:)?\/\//i, '');
  s = s.split(/[/?#]/)[0];
  s = s.replace(/^[^@]*@/, '');
  s = s.replace(/\.+$/, '');
  s = s.toLowerCase();
  s = s.replace(/^www\./, '');
  return s;
}

function monogram(siteName, hostName, heading) {
  var m = FIRST_LETTER.exec(_str(siteName))
    || FIRST_LETTER.exec(_str(hostName))
    || FIRST_LETTER.exec(_str(heading));
  return m ? m[0].toUpperCase() : '·';
}

function framingStyle(framing, imageFit) {
  var f = framing && typeof framing === 'object' ? framing : {};
  var zoom = _clamp(f.zoom, 100, 400, 100);
  var x = _clamp(f.x, 0, 100, 50);
  var y = _clamp(f.y, 0, 100, 50);
  var fit = imageFit === 'contain' ? 'contain' : 'cover';
  return 'object-fit:' + fit + ';object-position:' + x + '% ' + y + '%;'
    + 'transform:scale(calc(' + zoom + ' / 100));transform-origin:' + x + '% ' + y + '%';
}

function classifyShape(w, h) {
  var aspect = w / Math.max(1, h);
  var table = TOOL_RULES && TOOL_RULES.shared && TOOL_RULES.shared['shape-classes'];
  var classes = table && Array.isArray(table.classes) ? table.classes : [];
  for (var i = 0; i < classes.length; i++) {
    var cls = classes[i];
    var minOk = cls.minAspect == null || aspect >= cls.minAspect;
    var maxOk = cls.maxAspect == null || aspect < cls.maxAspect;
    if (minOk && maxOk) return cls.id;
  }
  return aspect < 0.85 ? 'tall' : aspect < 1.2 ? 'square' : aspect < 2.2 ? 'wide' : 'banner';
}

function estimateLines(text, fontPx, maxWidthPx) {
  var clean = _str(text);
  if (!clean) return 0;
  var charW = Math.max(1, fontPx * 0.54);
  var charsPerLine = Math.max(1, Math.floor(maxWidthPx / charW));
  var paragraphs = clean.split(/\r?\n/);
  var total = 0;
  for (var p = 0; p < paragraphs.length; p++) {
    var words = paragraphs[p].trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      total += 1;
      continue;
    }
    var lineLen = 0;
    var lines = 1;
    for (var w = 0; w < words.length; w++) {
      var wordLen = words[w].length;
      if (wordLen > charsPerLine) {
        if (lineLen > 0) {
          lines += 1;
          lineLen = 0;
        }
        lines += Math.ceil(wordLen / charsPerLine) - 1;
        lineLen = wordLen % charsPerLine || charsPerLine;
      } else if (lineLen === 0) {
        lineLen = wordLen;
      } else if (lineLen + 1 + wordLen <= charsPerLine) {
        lineLen += 1 + wordLen;
      } else {
        lines += 1;
        lineLen = wordLen;
      }
    }
    total += lines;
  }
  return total;
}

function nextLargerSizeLabel(w, h) {
  var area = w * h;
  var best = null;
  var keys = Object.keys(SIZES);
  for (var i = 0; i < keys.length; i++) {
    var s = SIZES[keys[i]];
    var a = s.w * s.h;
    if (a > area && (!best || a < best.area)) {
      best = { area: a, label: s.label };
    }
  }
  return best ? best.label : 'a larger custom size';
}

async function resolveBrandRadius(ornament) {
  if (ornament === 'plain') return '0px';
  try {
    if (host && host.tokens && typeof host.tokens.resolve === 'function') {
      var refs = ['{shape.radius}', '{shape.radius.md}', '{shape.radius.sm}'];
      for (var i = 0; i < refs.length; i++) {
        var v = await host.tokens.resolve(refs[i]);
        if (typeof v === 'number' && isFinite(v) && v >= 0) return v + 'px';
        if (typeof v === 'string' && v.trim() && v.indexOf('{') === -1) return v.trim();
        if (v && typeof v === 'object' && typeof v.value === 'number' && isFinite(v.value)) {
          return v.value + (typeof v.unit === 'string' ? v.unit : 'px');
        }
      }
    }
  } catch (_) { /* Keep default radius when token is absent. */ }
  return '';
}

async function resolveLogoClearSpace(logoHeightPx) {
  var fallback = Math.max(8, Math.round(logoHeightPx * 0.5));
  try {
    if (host && host.tokens && typeof host.tokens.snapshot === 'function') {
      var snap = await host.tokens.snapshot();
      var doc = snap && snap.document;
      var ext = doc && doc.$extensions && doc.$extensions['com.suse.lolly'];
      var clear = ext && ext.marks && ext.marks.default && ext.marks.default.clearSpace;
      if (typeof clear === 'number' && isFinite(clear) && clear > 0) {
        return Math.max(fallback, Math.round(logoHeightPx * clear));
      }
    }
  } catch (_) { /* Use default half-height clear space. */ }
  return fallback;
}

function isDarkSurface(hex) {
  return surfaceContrast('#ffffff', hex) >= surfaceContrast('#111417', hex);
}

function activeSlots(kind, args, hostName) {
  var heading = _str(args.heading);
  var subheading = ['message', 'release', 'speaker', 'title-card', 'lower-third', 'chapter', 'end-card'].indexOf(kind) !== -1
    ? _str(args.subheading) : '';
  var body = ['message', 'release', 'quote', 'link', 'end-card'].indexOf(kind) !== -1
    ? _str(args.body) : '';
  var eyebrow = ['message', 'release', 'title-card', 'chapter', 'end-card'].indexOf(kind) !== -1
    ? _str(args.eyebrow) : '';
  var version = kind === 'release' ? _str(args.version) : '';
  var chapterNumber = kind === 'chapter' ? _str(args.chapterNumber) : '';
  var author = ['speaker', 'quote', 'lower-third'].indexOf(kind) !== -1 ? _str(args.sourceAuthor) : '';
  var jobTitle = ['speaker', 'quote', 'lower-third'].indexOf(kind) !== -1 ? _str(args.jobTitle) : '';
  var cta = ['release', 'end-card'].indexOf(kind) !== -1 ? _str(args.cta) : '';
  var siteName = kind === 'link' ? _str(args.siteName) : '';
  var shownHost = ['link', 'end-card'].indexOf(kind) !== -1 ? hostName : '';
  return {
    heading: heading,
    subheading: subheading,
    body: body,
    eyebrow: eyebrow,
    version: version,
    chapterNumber: chapterNumber,
    author: author,
    jobTitle: jobTitle,
    cta: cta,
    siteName: siteName,
    shownHost: shownHost,
  };
}

function fitTypography(slots, kindRule, availW, availH, shortSide, isLowerThird) {
  var holds = (kindRule && kindRule.holds) || {};
  var minHeading = (holds.heading && holds.heading.minPx) || 18;
  var minBody = (holds.body && holds.body.minPx)
    || (holds.subheading && holds.subheading.minPx)
    || (holds.sourceAuthor && holds.sourceAuthor.minPx)
    || 14;
  var minTextPx = Math.min(minHeading, minBody);

  var idealHeading = Math.max(minHeading, Math.min(72, Math.round(shortSide * (isLowerThird ? 0.055 : 0.072))));
  var idealSub = Math.max(minBody, Math.min(36, Math.round(shortSide * 0.036)));
  var idealBody = Math.max(minBody, Math.min(28, Math.round(shortSide * 0.03)));
  var idealMeta = Math.max(12, Math.min(22, Math.round(shortSide * 0.024)));

  var steps = [1.0, 0.88, 0.78, 0.68, 0.58, 0.5, 0.42, 0.35];
  var chosen = null;

  for (var s = 0; s < steps.length; s++) {
    var scale = steps[s];
    var hPx = Math.max(minHeading, Math.round(idealHeading * scale));
    var subPx = Math.max(minBody, Math.round(idealSub * scale));
    var bPx = Math.max(minBody, Math.round(idealBody * scale));
    var mPx = Math.max(minTextPx, Math.round(idealMeta * scale));

    var usedH = 0;
    if (slots.heading) usedH += estimateLines(slots.heading, hPx, availW) * hPx * 1.18 + 10;
    if (slots.subheading) usedH += estimateLines(slots.subheading, subPx, availW) * subPx * 1.32 + 8;
    if (slots.body) usedH += estimateLines(slots.body, bPx, availW) * bPx * 1.42 + 8;
    if (slots.author) usedH += estimateLines(slots.author, subPx, availW) * subPx * 1.28 + 4;
    if (slots.jobTitle) usedH += estimateLines(slots.jobTitle, mPx, availW) * mPx * 1.32 + 4;
    if (slots.cta || slots.shownHost) usedH += mPx * 1.35 + 8;

    chosen = {
      headingPx: hPx,
      subheadingPx: subPx,
      bodyPx: bPx,
      metaPx: mPx,
      usedH: usedH,
      fits: usedH <= availH,
    };
    if (chosen.fits) break;
  }

  var textSizesPx = {};
  if (slots.heading) textSizesPx.heading = _round2(chosen.headingPx);
  if (slots.subheading) textSizesPx.subheading = _round2(chosen.subheadingPx);
  if (slots.body) textSizesPx.body = _round2(chosen.bodyPx);
  if (slots.author) textSizesPx.sourceAuthor = _round2(chosen.subheadingPx);
  if (slots.jobTitle) textSizesPx.jobTitle = _round2(chosen.metaPx);

  return {
    headingPx: chosen.headingPx,
    subheadingPx: chosen.subheadingPx,
    bodyPx: chosen.bodyPx,
    metaPx: chosen.metaPx,
    minTextPx: minTextPx,
    textSizesPx: textSizesPx,
    refused: !chosen.fits,
  };
}

async function computeCard(args, palette, canvasSize) {
  var kindsTable = (TOOL_RULES && TOOL_RULES.kinds) || {};
  var rawKind = _str(args.kind);
  var kind = Object.prototype.hasOwnProperty.call(kindsTable, rawKind) ? rawKind : DEFAULT_KIND;
  var kindRule = kindsTable[kind] || {};

  var sizeId = Object.prototype.hasOwnProperty.call(SIZES, _str(args.size)) ? _str(args.size) : DEFAULT_SIZE;
  var preset = SIZES[sizeId];
  var hasCustomCanvas = canvasSize && canvasSize.width > 0 && canvasSize.height > 0
    && !(Math.round(canvasSize.width) === 1200 && Math.round(canvasSize.height) === 630 && sizeId !== DEFAULT_SIZE);
  var cardW = hasCustomCanvas ? Math.round(canvasSize.width) : preset.w;
  var cardH = hasCustomCanvas ? Math.round(canvasSize.height) : preset.h;
  var shortSide = Math.min(cardW, cardH);

  var shapeClass = classifyShape(cardW, cardH);
  var ruleLayout = (kindRule.shapes && kindRule.shapes[shapeClass]) || 'stack';
  var contentLayout = _str(args.contentLayout);
  var shapeLayout = (contentLayout && contentLayout !== 'auto') ? contentLayout : ruleLayout;

  var ornament = args.ornament === 'plain' ? 'plain' : 'standard';
  var rawStyle = _str(args.style);
  var style = Object.prototype.hasOwnProperty.call(CARD_STYLES, rawStyle) ? rawStyle : 'classic';
  var isStyled = style !== 'classic';
  var isLink = kind === 'link';
  var isQuote = kind === 'quote';
  var isLowerThird = kind === 'lower-third';
  var isChapter = kind === 'chapter';
  var canHaveMedia = ['message', 'release', 'speaker', 'quote', 'link', 'title-card', 'end-card'].indexOf(kind) !== -1;

  var thumb = args.image && typeof args.image === 'object' ? args.image : null;
  var hasThumb = !!(thumb && typeof thumb.url === 'string' && thumb.url);
  var showMedia = canHaveMedia && shapeLayout !== 'text' && (hasThumb || isLink);

  var hostName = hostDisplay(args.url);
  var slots = activeSlots(kind, args, hostName);

  var wantLogo = args.brandLogo !== false;
  var logoGround = style === 'contrast' ? palette.surfaceAccent : palette.surfacePaper;
  var logoAsset = wantLogo ? await resolveBrandLogo(isDarkSurface(logoGround), false) : null;
  var logoUrl = logoAsset ? logoAsset.url : '';
  var logoWarn = brandLogoWarning(wantLogo && !logoUrl);
  var hasLogo = Boolean(logoUrl);
  var logoMetric = await resolveBrandLogoSize(args.logoSize || 'standard', shortSide, 'px');
  var logoClearSpacePx = await resolveLogoClearSpace(logoMetric.value);

  var padPx = Math.max(18, Math.round(shortSide * 0.065));
  var gapPx = Math.max(10, Math.round(shortSide * 0.028));

  var mediaW = 0;
  var mediaH = 0;
  if (showMedia) {
    if (shapeLayout === 'split') mediaW = Math.round(cardW * 0.4);
    else if (shapeLayout === 'strip') mediaW = Math.round(cardW * 0.28);
    else if (shapeLayout === 'stack' || shapeLayout === 'title-frame') mediaH = Math.round(cardH * 0.44);
  }

  var hasChip = Boolean(slots.siteName || slots.shownHost);
  var hasTopMeta = Boolean(slots.eyebrow || slots.version);
  var hasHeader = Boolean(hasLogo || (isLink ? hasChip : hasTopMeta));

  var headerH = hasHeader
    ? Math.max(hasLogo ? logoMetric.value + logoClearSpacePx : 0, Math.round(shortSide * 0.06)) + gapPx
    : 0;

  var availW = Math.max(120, cardW - mediaW - padPx * 2);
  var availH = Math.max(60, cardH - mediaH - padPx * 2 - headerH);
  if (isLowerThird) {
    availH = Math.max(60, Math.round((cardH - padPx * 2) * 0.55));
  }

  var fit = fitTypography(slots, kindRule, availW, availH, shortSide, isLowerThird);
  var nextSizeLabel = fit.refused ? nextLargerSizeLabel(cardW, cardH) : '';
  var refusalReason = fit.refused
    ? 'Text does not fit at the smallest type step (' + fit.minTextPx + ' px). Shorten the copy or choose ' + nextSizeLabel + '.'
    : '';
  _lastRefusal = refusalReason;

  var notices = Object.assign({}, palette.inputNotices || {});
  if (fit.refused) {
    notices.size = { tone: 'error', text: refusalReason };
  }

  var metrics = {
    kind: kind,
    style: style,
    shapeClass: shapeClass,
    shapeLayout: shapeLayout,
    canvasWidthPx: cardW,
    canvasHeightPx: cardH,
    logoHeightPx: _round2(logoMetric.value),
    logoFloorPx: _round2(logoMetric.floor),
    logoClearSpacePx: _round2(logoClearSpacePx),
    minTextPx: _round2(fit.minTextPx),
    textSizesPx: fit.textSizesPx,
    refused: fit.refused,
    refusalReason: refusalReason,
    nextSizeLabel: nextSizeLabel,
  };

  return {
    kind: kind,
    kindLabel: kindRule.label || kind,
    isLink: isLink,
    isQuote: isQuote,
    isLowerThird: isLowerThird,
    isChapter: isChapter,
    isPlain: ornament === 'plain',
    shapeClass: shapeClass,
    shapeLayout: shapeLayout,
    cardW: cardW,
    cardH: cardH,
    ground: args.ground || 'surface',
    style: style,
    isStyled: isStyled,
    ornament: ornament,
    brandRadius: await resolveBrandRadius(ornament),
    accentTextColor: palette.surfaceAccentText || palette.surfaceAccent,

    padPx: padPx,
    gapPx: gapPx,
    headingPx: fit.headingPx,
    subheadingPx: fit.subheadingPx,
    bodyPx: fit.bodyPx,
    metaPx: fit.metaPx,
    chapterPx: Math.max(36, Math.round(fit.headingPx * 1.85)),

    showMedia: showMedia,
    hasThumb: hasThumb,
    framingStyle: framingStyle(args.imageFraming, args.imageFit),
    monogram: monogram(slots.siteName, slots.shownHost, slots.heading),

    hasLogo: hasLogo,
    logoUrl: logoUrl,
    logoHeightCss: logoMetric.css,
    logoHeightPx: logoMetric.value,
    logoClearSpacePx: logoClearSpacePx,
    _logoWarning: logoWarn,

    hasChip: hasChip,
    hasTopMeta: hasTopMeta,
    hasHeader: hasHeader,
    eyebrowText: slots.eyebrow,
    versionText: slots.version,
    chapterNumberText: slots.chapterNumber,
    hostDisplay: slots.shownHost,
    siteText: slots.siteName,
    headingText: slots.heading,
    subheadingText: slots.subheading,
    bodyText: slots.body,
    authorText: slots.author,
    jobTitleText: slots.jobTitle,
    showPerson: Boolean((kind === 'speaker' || kind === 'quote') && (slots.author || slots.jobTitle)),
    ctaText: slots.cta,
    showEndUrl: Boolean(kind === 'end-card' && slots.shownHost),
    hasFooterLine: Boolean(slots.cta || (kind === 'end-card' && slots.shownHost)),
    headingLabel: slots.heading || 'untitled card',

    refused: fit.refused,
    refusalReason: refusalReason,
    nextSizeLabel: nextSizeLabel,
    cardMetricsJson: JSON.stringify(metrics),
    inputNotices: notices,
  };
}

function toValues(model) {
  return Object.fromEntries(model.map(function (i) { return [i.id, i.value]; }));
}

async function surfaceRender(model, canvasSize) {
  var values = toValues(model);
  var palette = await toolSurface(values, { ink: 'color' }, model);
  var result = await computeCard(values, palette, canvasSize);
  return Object.assign({}, palette, result);
}

function onInit(ctx) {
  return surfaceRender(ctx.model, ctx.canvasSize);
}

function onInput(ctx) {
  return surfaceRender(ctx.model, ctx.canvasSize);
}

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
