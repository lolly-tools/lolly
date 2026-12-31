// SPDX-License-Identifier: MPL-2.0
// Logo in Motion: a design system's logo as an opening, an end card, a partnership or an
// app icon, still or moving.
//
// 1. THE ARTWORK IS NEVER CHANGED. A logo is placed whole, in a version the design system
//    has for the ground under it. It is not recoloured, stretched, cropped, turned or
//    taken apart. Motion moves the whole logo, or a block of colour in front of it.
//
// 2. RULES. Clear space, the smallest size and the allowed treatments come from the
//    design system's own mark rules where it states them.
//
// 3. The frame is worked out here, in percent of the canvas, for its shape and size.
//    Colours come from the design system's semantic colours, and each part knows the
//    colour under it.
//
// 4. MOTION is data here: when each part starts, for how long and by which keyframes. The
//    template's script plays it and lets an export seek it.
//
// Nothing here touches the page, so the hooks can run in a Worker.

const PIECES = { logo: 1, endcard: 1, partner: 1, icon: 1 };
const ARRANGEMENTS = { fields: 1, centre: 1, corner: 1, split: 1 };
const GROUNDS = { paper: 1, ink: 1, lead: 1, tint: 1 };
const ARRIVALS = { none: 1, fade: 1, rise: 1, uncover: 1, pass: 1 };
const JOINERS = { rule: 1, times: 1, plus: 1, none: 1 };
// A partner with no file is written out at this share of its box's height.
const NAME_SIZE = 0.78;
const FROM = { left: 'lg-wipe-left', right: 'lg-wipe-right', up: 'lg-wipe-up', down: 'lg-wipe-down' };

function own(table, key) { return Object.hasOwn(table, key); }
function pick(table, key, fallback) { return typeof key === 'string' && own(table, key) ? key : fallback; }
function str(v) { return typeof v === 'string' ? v.trim() : ''; }
function pct(v, of) { return (Math.round(v / of * 1e5) / 1e3) + '%'; }

// === lolly:shared brand-frame - generated from community/_shared/brand-frame.js; edit there and run pnpm run sync:shared ===
// ── colour ──────────────────────────────────────────────────────────────────

function hex(v) {
  if (v && typeof v === 'object' && typeof v.hex === 'string') v = v.hex;
  if (typeof v !== 'string') return '';
  const s = v.trim().toLowerCase();
  if (/^#[0-9a-f]{8}$/.test(s)) return s.slice(0, 7);
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  return '';
}

function luminance(h) {
  function lin(i) {
    const x = parseInt(h.slice(i, i + 2), 16) / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  }
  return 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
}

function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function mix(a, b, t) {
  let out = '#';
  for (let i = 1; i <= 5; i += 2) {
    const p = parseInt(a.slice(i, i + 2), 16), q = parseInt(b.slice(i, i + 2), 16);
    out += Math.round(p + (q - p) * t).toString(16).padStart(2, '0');
  }
  return out;
}

// The first candidate that reads on `ground`, else whichever came closest.
function readable(candidates, ground, min) {
  let best = '', score = -1;
  for (let i = 0; i < candidates.length; i++) {
    if (!candidates[i]) continue;
    const c = contrast(candidates[i], ground);
    if (c >= min) return candidates[i];
    if (c > score) { best = candidates[i]; score = c; }
  }
  return best;
}

function durationMs(v) {
  let n = 0, unit = 'ms';
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string') {
    const m = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*(ms|s)\s*$/i.exec(v);
    if (m) { n = Number(m[1]); unit = m[2].toLowerCase(); }
  } else if (v && typeof v === 'object' && typeof v.value === 'number') { n = v.value; unit = v.unit; }
  if (!(n > 0)) return 0;
  return Math.min(4000, unit === 's' ? n * 1000 : n);
}

function curveCss(v) {
  if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.timingFunction)) v = v.timingFunction;
  if (!Array.isArray(v) || v.length !== 4 || !v.every(Number.isFinite)) return '';
  if (v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) return '';
  return 'cubic-bezier(' + v.join(',') + ')';
}

// Read once and kept, because onInput runs on every keystroke. A theme or colourway switch
// reaches onInput as '__tokens', which drops the kept answers.
let _theme = null;

async function readTheme() {
  if (_theme) return _theme;
  const t = { lead: '', onLead: '', partner: '', surface: '', text: '', short: 0, long: 0, ease: '', rules: {} };
  async function read(ref) {
    try { return await host.tokens.resolve('{' + ref + '}'); } catch { return null; }
  }
  if (typeof host !== 'undefined' && host && host.tokens && host.tokens.resolve) {
    const v = await Promise.all([
      read('color.semantic.primary'), read('color.semantic.on-primary'), read('color.semantic.secondary'),
      read('color.semantic.surface'), read('color.semantic.text'),
      read('motion.duration.medium'), read('motion.duration.long'), read('motion.curve.emphasised'),
    ]);
    t.lead = hex(v[0]); t.onLead = hex(v[1]); t.partner = hex(v[2]); t.surface = hex(v[3]); t.text = hex(v[4]);
    t.short = durationMs(v[5]); t.long = durationMs(v[6]); t.ease = curveCss(v[7]);
    try {
      const snap = typeof host.tokens.snapshot === 'function' ? await host.tokens.snapshot() : null;
      const ext = snap && snap.document && snap.document.$extensions && snap.document.$extensions['com.suse.lolly'];
      const rules = ext && ext.marks && ext.marks.default;
      if (rules && typeof rules === 'object') t.rules = rules;
    } catch { /* A design system with no readable rules states none. */ }
  }
  t.lead = t.lead || '#2563eb';
  t.surface = t.surface || '#ffffff';
  t.text = t.text || '#17232b';
  t.onLead = t.onLead || readable([t.surface, t.text], t.lead, 4.5);
  t.partner = t.partner || mix(t.lead, t.text, 0.5);
  _theme = t;
  return t;
}

// A word colour for a ground: the design system's own where one reads.
function inkOn(ground, t) {
  const first = ground === t.lead ? t.onLead : luminance(ground) < 0.179 ? t.surface : t.text;
  return readable([first, t.text, t.surface, t.onLead, '#111111', '#ffffff'], ground, 4.5);
}

// ── the logo ────────────────────────────────────────────────────────────────

function allows(t, treatment) {
  const list = t.rules.treatments;
  return !Array.isArray(list) || !list.length || list.includes(treatment);
}

// The design system's own logo for the colour under it: the reversed version on a dark
// ground, and one ink where the lead colour would sit on itself. Only declared versions.
async function brandLogo(on, t, want) {
  if (typeof host === 'undefined' || !host || !host.tokens || !host.tokens.resolve || !host.assets || !host.assets.get) return null;
  const dark = luminance(on) < 0.179;
  const oneInk = (want.oneInk || contrast(t.lead, on) < 1.25) && allows(t, 'mono');
  const treatments = oneInk ? ['mono', 'primary'] : allows(t, 'mono') ? ['primary', 'mono'] : ['primary'];
  const shapes = want.shape === 'upright' ? ['vertical-', 'horizontal-'] : ['horizontal-', 'vertical-'];
  for (const treatment of treatments) for (const shape of shapes) {
    try {
      const id = await host.tokens.resolve('{asset.logo.' + shape + treatment + (dark ? '-reverse' : '') + '}');
      if (typeof id !== 'string' || !id.trim() || id.indexOf('{') !== -1) continue;
      const asset = await host.assets.get(id);
      if (asset && typeof asset.url === 'string' && asset.url) return asset;
    } catch { /* Try the next declared version. */ }
  }
  return null;
}

const _aspects = new Map();

// Width over height, from the record or the root of an SVG. 0 when neither states one.
async function aspectOf(asset) {
  if (!asset || !asset.url) return 0;
  if (asset.width > 0 && asset.height > 0) return asset.width / asset.height;
  const key = asset.id || asset.url;
  if (_aspects.has(key)) return _aspects.get(key);
  let a = 0;
  try {
    if (host.assets && host.assets.bytes && (asset.format === 'svg' || /^data:image\/svg|\.svg(?:[?#]|$)/.test(asset.url))) {
      const root = /<svg\b[^>]*>/i.exec(new TextDecoder().decode((await host.assets.bytes(asset.url)).slice(0, 8192)));
      const tag = root ? root[0] : '';
      const box = /\sviewBox\s*=\s*["']\s*[-\d.eE+]+[\s,]+[-\d.eE+]+[\s,]+([\d.eE+]+)[\s,]+([\d.eE+]+)/i.exec(tag);
      if (box) a = Number(box[1]) / Number(box[2]);
      else {
        const w = /\swidth\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag), h = /\sheight\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag);
        if (w && h) a = Number(w[1]) / Number(h[1]);
      }
    }
  } catch { a = 0; }
  a = Number.isFinite(a) && a > 0 ? a : 0;
  _aspects.set(key, a);
  return a;
}
// === /lolly:shared brand-frame ===

// The ground and three blocks that sit on it.
function palette(name, t) {
  let ground, one, two, three;
  if (name === 'lead') { ground = t.lead; one = t.text; two = t.partner; three = t.surface; }
  else if (name === 'ink') { ground = t.text; one = t.lead; two = t.partner; three = mix(t.text, t.lead, 0.26); }
  else if (name === 'tint') { ground = mix(t.surface, t.lead, 0.14); one = t.lead; two = t.text; three = t.partner; }
  else { ground = t.surface; one = t.lead; two = t.text; three = t.partner; }
  // A block that vanishes into the ground is no block. Step it towards the design system's
  // other colour, or towards the text where that is no help either.
  function apart(c, from) {
    if (contrast(c, from) >= 1.25) return c;
    const other = [t.partner, t.lead].find((x) => contrast(x, from) >= 1.6);
    return mix(from, other || inkOn(from, t), other ? 0.45 : 0.24);
  }
  one = apart(one, ground); two = apart(two, ground); three = apart(three, ground);
  return { ground: ground, one: one, two: contrast(two, one) >= 1.15 ? two : mix(one, ground, 0.45), three: three };
}

// ── the frame ───────────────────────────────────────────────────────────────

function shapeOf(w, h) { return w / h > 1.15 ? 'wide' : w / h < 0.87 ? 'tall' : 'square'; }

// Everything in px of the canvas: blocks of colour, a picture, one or two groups of logos,
// a line of words and a link. `on` is the colour under a part.
function frame(piece, arrangement, W, H, p, has) {
  const u = Math.min(W, H) / 100, m = 7.5 * u, shape = shapeOf(W, H), wide = shape === 'wide', tall = shape === 'tall';
  const out = { blocks: [], pic: null, wash: false, logos: null, other: null, line: null, link: null };
  const words = has.line || has.link;
  function block(x, y, w, h, fill, from) { out.blocks.push({ x: x, y: y, w: w, h: h, fill: fill, from: from }); }

  if (arrangement === 'split') {
    const a = wide ? { x: 0, y: 0, w: W / 2, h: H } : { x: 0, y: 0, w: W, h: H / 2 };
    const b = wide ? { x: W / 2, y: 0, w: W / 2, h: H } : { x: 0, y: H / 2, w: W, h: H / 2 };
    block(a.x, a.y, a.w, a.h, p.one, wide ? 'down' : 'left');
    const strip = piece === 'partner' && words ? 17 * u : 0;
    if (piece === 'partner') {
      const paper = has.paper;
      block(b.x, b.y, b.w, b.h, paper, wide ? 'up' : 'right');
      const foot = wide ? strip : 0;
      out.logos = { x: a.x + m, y: a.y + m, w: a.w - 2 * m, h: a.h - 2 * m - foot, a: 'center', on: p.one };
      out.even = true;
      out.other = { x: b.x + m, y: b.y + m, w: b.w - 2 * m, h: b.h - 2 * m - strip, a: 'center', on: paper };
      if (strip) {
        block(0, H - strip, W, strip, p.two, 'left');
        if (has.line) out.line = { x: m, y: H - strip, w: has.link ? W * 0.66 - m : W - 2 * m, h: strip, max: 5.4, v: 'middle', on: p.two };
        if (has.link) out.link = { x: W * 0.68, y: H - strip, w: W * 0.32 - m, h: strip, max: 3.6, a: 'right', v: 'middle', on: p.two };
      }
      return out;
    }
    if (has.pic) out.pic = b;
    if (words && has.pic) {
      out.logos = { x: a.x + m, y: a.y + m, w: a.w * 0.62, h: a.h * (wide ? 0.13 : 0.22), a: 'start', on: p.one };
      out.line = { x: a.x + m, y: a.y + a.h * 0.42, w: a.w - 2 * m, h: a.h * 0.58 - m - (has.link ? 10 * u : 0), max: 11, v: 'bottom', on: p.one };
      if (has.link) out.link = { x: a.x + m, y: a.y + a.h - m - 6 * u, w: a.w - 2 * m, h: 6 * u, max: 3.6, v: 'bottom', on: p.one };
      return out;
    }
    out.logos = { x: a.x + a.w * 0.2, y: a.y + a.h * 0.2, w: a.w * 0.6, h: a.h * 0.6, a: 'center', on: p.one };
    if (words) {
      out.line = { x: b.x + m, y: b.y + m, w: b.w - 2 * m, h: b.h - 2 * m - (has.link ? 10 * u : 0), max: 12, v: has.link ? 'top' : 'middle', on: p.ground };
      if (has.link) out.link = { x: b.x + m, y: b.y + b.h - m - 6 * u, w: b.w - 2 * m, h: 6 * u, max: 3.4, v: 'bottom', on: p.ground };
    } else if (!has.pic) {
      if (wide) { block(b.x, 0, b.w, H * 0.62, p.two, 'right'); block(b.x, H * 0.62, b.w * 0.5, H * 0.38, p.three, 'down'); }
      else { block(0, b.y, W * 0.62, b.h, p.two, 'left'); block(W * 0.62, b.y, W * 0.38, b.h * 0.5, p.three, 'right'); }
    }
    return out;
  }

  if (arrangement === 'fields') {
    let left = 0, top = 0, right = W, bottom = H;
    if (tall) {
      const head = has.pic ? H * 0.34 : H * 0.15;
      if (has.pic) { out.pic = { x: 0, y: 0, w: W, h: head }; } else block(0, 0, W, head, p.one, 'left');
      block(W * 0.74, head, W * 0.26, H * 0.1, p.two, 'right');
      block(0, H * 0.88, W * 0.58, H * 0.12, p.three, 'left');
      top = head + H * 0.1; bottom = H * 0.88;
    } else {
      const side = has.pic ? (wide ? 0.32 : 0.36) : (wide ? 0.14 : 0.17);
      if (has.pic) out.pic = { x: 0, y: 0, w: W * side, h: H }; else block(0, 0, W * side, H, p.one, 'up');
      block(W * 0.6, 0, W * 0.4, H * 0.17, p.two, 'right');
      block(W * 0.87, H * 0.64, W * 0.13, H * 0.36, p.three, 'up');
      left = W * side; top = H * 0.17; right = words ? W * 0.87 : W * 0.87;
    }
    const x = left + m, w = right - left - 2 * m, h = bottom - top;
    if (words) {
      const share = tall ? 0.3 : 0.36;
      out.logos = { x: x, y: top + h * 0.12, w: w, h: h * share, a: 'start', v: 'bottom', on: p.ground };
      out.line = { x: x, y: top + h * (0.12 + share) + 8 * u, w: w, h: h * (has.link ? 0.32 : 0.42) - 8 * u, max: 8, v: 'top', on: p.ground };
      if (has.link) out.link = { x: x, y: top + h * 0.8, w: w, h: h * 0.1, max: 3.6, v: 'bottom', on: p.ground };
    } else out.logos = { x: x + w * 0.1, y: top + h * 0.24, w: w * 0.8, h: h * 0.52, a: 'center', on: p.ground };
    return out;
  }

  if (arrangement === 'corner') {
    if (has.pic) {
      out.pic = tall ? { x: 0, y: 0, w: W, h: H * 0.44 } : { x: W * 0.56, y: 0, w: W * 0.44, h: H * 0.68 };
      if (tall) block(W * 0.7, H * 0.44, W * 0.3, H * 0.07, p.one, 'right'); else block(W * 0.56, H * 0.68, W * 0.15, H * 0.32, p.one, 'up');
    } else if (tall) { block(W * 0.5, 0, W * 0.5, H * 0.2, p.one, 'right'); block(W * 0.75, H * 0.2, W * 0.25, H * 0.1, p.two, 'right'); }
    else { block(W * 0.74, 0, W * 0.26, H * 0.5, p.one, 'down'); block(W * 0.87, H * 0.5, W * 0.13, H * 0.22, p.two, 'right'); }
    const foot = words ? (tall ? 0.1 : 0.15) * H : (tall ? 0.16 : 0.3) * H;
    out.logos = { x: m, y: H - m - foot, w: words && has.link && !tall ? W * 0.48 - m : W * (tall ? 0.76 : has.pic ? 0.44 : 0.6), h: foot, a: 'start', v: 'bottom', on: p.ground };
    if (has.line) {
      const y = tall ? H * (has.pic ? 0.51 : 0.3) + 5 * u : m;
      out.line = { x: m, y: y, w: tall ? W - 2 * m : W * (has.pic ? 0.56 : 0.74) - m - 4 * u, h: H - m - foot - 8 * u - y - (tall && has.link ? 9 * u : 0), max: 12, v: 'top', on: p.ground };
    }
    if (has.link) out.link = tall
      ? { x: m, y: H - m - foot - 13 * u, w: W - 2 * m, h: 7 * u, max: 3.6, v: 'bottom', on: p.ground }
      : { x: W * (has.pic ? 0.72 : 0.5), y: H - m - foot, w: W * (has.pic ? 0.28 : 0.5) - m, h: foot, max: 3.4, a: 'right', v: 'bottom', on: p.ground };
    return out;
  }

  // Centred.
  if (has.pic) { out.pic = { x: 0, y: 0, w: W, h: H }; out.wash = true; }
  const span = W * (tall ? 0.76 : 0.62);
  if (words) {
    const row = piece === 'partner' && !wide, h = H * (row ? 0.38 : tall ? 0.15 : 0.24), y = H * (row ? 0.14 : tall ? 0.32 : 0.21);
    out.logos = { x: (W - span) / 2, y: y, w: span, h: h, a: 'center', v: 'bottom', on: p.ground };
    if (has.line) out.line = { x: m, y: y + h + 7 * u, w: W - 2 * m, h: H * (tall ? 0.16 : 0.24), max: 8, a: 'center', v: 'top', on: p.ground };
    if (has.link) out.link = { x: m, y: H - m - 7 * u, w: W - 2 * m, h: 7 * u, max: 3.4, a: 'center', v: 'bottom', on: p.ground };
  } else {
    const row = piece === 'partner', h = H * (row ? (wide ? 0.4 : 0.64) : tall ? 0.24 : 0.4), wideRow = row ? W - 2 * m : span;
    out.logos = { x: (W - wideRow) / 2, y: (H - h) / 2, w: wideRow, h: h, a: 'center', on: p.ground };
  }
  return out;
}

// Sizes for a group of logos: the same area each, so a long wordmark and a round badge
// carry the same weight, then as large as the group allows. Returns px heights and the gap.
function groupSizes(items, cell, stacked, clear, minPx) {
  const weights = items.map((it) => ({ w: Math.sqrt(it.aspect), h: 1 / Math.sqrt(it.aspect) }));
  const tallest = Math.max(...weights.map((w) => w.h)), widest = Math.max(...weights.map((w) => w.w));
  // The gap is the clear space of the taller neighbour, with a joiner in the middle of it.
  const gap = Math.max(0.7, clear * 2) * Math.min(1.1, tallest);
  const along = weights.reduce((n, w) => n + (stacked ? w.h : w.w), 0) + gap * (items.length - 1);
  const k = Math.min((stacked ? cell.h : cell.w) / along, stacked ? cell.w / widest : cell.h / tallest);
  // A smallest size is met where the group has the room.
  const smallest = Math.min(...weights.map((w) => w.h)) * k;
  const lift = minPx > 0 && smallest < minPx ? Math.min(minPx / smallest, Math.min((stacked ? cell.h : cell.w) / (along * k), (stacked ? cell.w / widest : cell.h / tallest) / k)) : 1;
  return { side: k * lift, heights: weights.map((w) => w.h * k * lift), widths: weights.map((w) => w.w * k * lift), gap: gap * k * lift };
}

// ── the piece ───────────────────────────────────────────────────────────────

function values(model) {
  const o = {};
  (model || []).forEach((i) => { o[i.id] = i.value; });
  return o;
}

async function render(ctx) {
  const v = values(ctx.model), t = await readTheme();
  const size = ctx.canvasSize && ctx.canvasSize.width > 0 && ctx.canvasSize.height > 0 ? ctx.canvasSize : { width: 1920, height: 1080 };
  const W = size.width, H = size.height, u = Math.min(W, H) / 100;
  const piece = pick(PIECES, v.piece, 'logo'), arrive = pick(ARRIVALS, v.arrive, 'none'), ground = pick(GROUNDS, v.ground, 'paper');
  const arrangement = pick(ARRANGEMENTS, v.arrangement, 'fields');
  const p = palette(ground, t);
  const clear = Math.min(2, Math.max(0.25, Number(t.rules.clearSpace && t.rules.clearSpace.value) || 0.35));
  const minPx = Number(t.rules.minSize && t.rules.minSize.px) || 0;
  const scale = Math.min(1.4, Math.max(0.5, (Number(v.logoScale) || 100) / 100));
  const see = v.transparentBg === true || v.transparentBg === 'true';
  const custom = v.logo && v.logo.url ? v.logo : null;
  let missing = false;

  async function ownLogo(on, upright) {
    const asset = custom || await brandLogo(on, t, { shape: v.logoShape === 'upright' || (v.logoShape !== 'wide' && upright) ? 'upright' : 'wide', oneInk: v.logoInk === 'one' });
    if (!asset) { missing = true; return null; }
    return { url: asset.url, aspect: (await aspectOf(asset)) || 2.6, own: true };
  }

  const parts = { lgIcon: null, lgBlocks: [], lgPic: null, lgWash: '', lgLogos: null, lgOther: null, lgLine: null, lgLink: null };
  const order = { blocks: 0 };

  function place(b) { return 'left:' + pct(b.x, W) + ';top:' + pct(b.y, H) + ';width:' + pct(b.w, W) + ';height:' + pct(b.h, H); }
  const V = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }, A = { start: 'flex-start', center: 'center', right: 'flex-end' };

  // One group of logos, in a row or a column, whichever draws them larger. Sizes are shares
  // of the group's own box, so the stage can be shown at any scale.
  function group(cell, items, joiner, even) {
    const across = groupSizes(items, cell, false, clear, minPx), down = groupSizes(items, cell, true, clear, minPx);
    const stacked = items.length > 1 && down.side > across.side * 1.15, s = stacked ? down : across;
    if (even) even.side = Math.min(even.side, s.side);
    const total = (stacked ? s.heights : s.widths).reduce((n, x) => n + x, 0) + s.gap * (items.length - 1);
    const grow = Math.min(scale * (even && even.final ? even.side / s.side : 1), (stacked ? cell.h : cell.w) / total, stacked ? cell.w / Math.max(...s.widths) : cell.h / Math.max(...s.heights));
    function type(px) { return 'font-size:' + (Math.round(px / u * 1e3) / 1e3) + 'cqmin'; }
    const row = [];
    items.forEach((it, i) => {
      if (i) {
        const kind = i === 1 ? joiner : 'none', gap = s.gap * grow, thin = 0.28 * u;
        row.push({
          joint: true, kind: kind, mark: kind === 'times' ? '×' : kind === 'plus' ? '+' : '',
          style: (stacked ? 'width:100%;height:' + pct(gap, cell.h) : 'height:100%;width:' + pct(gap, cell.w)) + ';' + type(gap * 0.5),
          rule: kind !== 'rule' ? '' : stacked
            ? 'height:' + pct(thin, gap) + ';width:' + pct(Math.max(...s.widths) * grow * 0.5, cell.w)
            : 'width:' + pct(thin, gap) + ';height:' + pct(Math.max(...s.heights) * grow * 1.15, cell.h),
        });
      }
      const h = s.heights[i] * grow, w = s.widths[i] * grow;
      row.push({ logo: true, url: it.url, name: it.name, style: 'width:' + pct(w, cell.w) + ';height:' + pct(h, cell.h), type: type(h * NAME_SIZE) });
    });
    return { style: place(cell) + ';color:' + inkOn(cell.on, t) + ';flex-direction:' + (stacked ? 'column' : 'row') + ';justify-content:' + (stacked ? V[cell.v] || 'center' : A[cell.a] || 'center') + ';align-items:' + (stacked ? A[cell.a] || 'center' : V[cell.v] || 'center'), row: row };
  }

  if (piece === 'icon') {
    const side = Math.min(W, H), shape = ['full', 'rounded', 'circle'].includes(v.iconShape) ? v.iconShape : 'rounded';
    const cell = { x: (W - side) / 2, y: (H - side) / 2, w: side, h: side };
    const logo = await ownLogo(p.ground, true);
    const inner = side * (shape === 'circle' ? 0.54 : 0.6);
    parts.lgIcon = { style: place(cell) + ';background:' + p.ground + ';border-radius:' + (shape === 'circle' ? '50%' : shape === 'rounded' ? '22.5%' : '0') };
    if (logo) parts.lgLogos = group({ x: (W - inner) / 2, y: (H - inner) / 2, w: inner, h: inner, a: 'center', on: p.ground }, [logo], 'none');
  } else {
    const line = str(v.heading), link = str(v.link), pic = !!(v.picture && v.picture.url);
    const partners = (Array.isArray(v.partners) ? v.partners : []).filter((r) => r && ((r.logo && r.logo.url) || str(r.name))).slice(0, 6);
    const withPartners = piece === 'partner';
    const paper = luminance(t.surface) > 0.5 ? t.surface : '#ffffff';
    const f = frame(piece, arrangement, W, H, p, { line: piece !== 'logo' && !!line, link: piece !== 'logo' && !!link, pic: pic, paper: paper });
    const guests = withPartners ? await Promise.all(partners.map(async (r) => {
      const url = r.logo && r.logo.url ? r.logo.url : '', name = str(r.name);
      return { url: url, name: name, aspect: url ? (await aspectOf(r.logo)) || 2.4 : Math.min(9, Math.max(1.4, name.length * 0.56 * NAME_SIZE)) };
    })) : [];
    const upright = f.logos.h > f.logos.w * 0.62 && !withPartners;
    const mine = await ownLogo(f.logos.on, upright);
    const items = (mine ? [mine] : []).concat(f.other ? [] : guests);
    // Two panels, one weight: both sides take the size the tighter one allows.
    const even = f.even && guests.length ? { side: Infinity, final: false } : null;
    for (let pass = even ? 0 : 1; pass < 2; pass++) {
      if (even) even.final = pass === 1;
      if (items.length) parts.lgLogos = group(f.logos, items, pick(JOINERS, v.joiner, 'rule'), even);
      if (f.other && guests.length) parts.lgOther = group(f.other, guests, 'none', even);
    }
    parts.lgBlocks = f.blocks.map((b) => ({ style: place(b) + ';background:' + b.fill, from: b.from }));
    if (f.pic) parts.lgPic = { style: place(f.pic) };
    if (f.wash) parts.lgWash = 'background:' + p.ground + ';opacity:' + washStrength(p.ground, inkOn(p.ground, t));
    function words(c, text) { return { style: place(c) + ';color:' + inkOn(c.on, t) + ';--max:' + c.max + ';justify-content:' + (V[c.v] || 'flex-start') + ';text-align:' + (c.a === 'right' ? 'end' : c.a === 'center' ? 'center' : 'start'), text: text }; }
    if (f.line && line) parts.lgLine = words(f.line, line);
    if (f.link && link) parts.lgLink = words(f.link, link);
  }

  if (typeof host !== 'undefined' && host && host.log && missing && !_warned) {
    host.log('warn', 'A logo for this background is unavailable in the active design system. Add a matching mark in Logos, or choose another ground.');
  }
  _warned = missing;

  const motion = arrive === 'none' ? null : timing(arrive, parts, t, Math.min(12, Math.max(0.5, Number(v.hold) || 2)) * 1000, v.leave === true || v.leave === 'true');
  return Object.assign(parts, {
    lgClass: 'lg-' + piece + (motion ? ' lg-by-' + arrive : ''),
    lgStyle: 'background:' + (see || piece === 'icon' ? 'transparent' : p.ground) + ';color:' + inkOn(p.ground, t),
    lgPass: arrive === 'pass' && piece !== 'icon' ? { style: 'background:' + ([t.partner, t.lead].find((c) => contrast(c, p.ground) >= 1.5) || p.one) } : null,
    lgHasMotion: !!motion,
    lgClipMs: motion ? motion.clip : 0,
    lgMotionJson: motion ? JSON.stringify(motion) : '',
    lgEmpty: missing && !parts.lgLogos,
  });
}

let _warned = false;

// The least colour over a picture that keeps `ink` readable on its lightest and darkest pixel.
function washStrength(ground, ink) {
  for (let a = 0.5; a < 0.94; a += 0.02) {
    if (Math.min(contrast(ink, mix('#000000', ground, a)), contrast(ink, mix('#ffffff', ground, a))) >= 4.5) return Math.round(a * 100) / 100;
  }
  return 0.94;
}

// lg-timing-start
// When each part starts, in ms. The ground is built first, then the picture, the logo, its
// partners, and last the words. Every part ends at its finished place.
function timing(arrive, parts, t, holdMs, leave) {
  const unit = t.short || 420, block = t.long || 760, gap = Math.round(unit * 0.24), ease = t.ease || 'cubic-bezier(0.2,0,0,1)';
  const steps = {}, pass = arrive === 'pass' && !parts.lgIcon;
  let at = 0, end = 0;
  function put(name, frames, start, ms, curve) {
    steps[name] = frames + ' ' + Math.round(ms) + 'ms ' + (curve || ease) + ' ' + Math.round(start) + 'ms';
    end = Math.max(end, start + ms);
  }
  if (pass) {
    // One block of colour crosses the frame. What it leaves behind is the finished piece.
    const cross = block * 1.7;
    put('pass', 'lg-pass', 0, cross, 'linear');
    at = cross * 0.5;
    if (parts.lgPic) put('pic', 'lg-cut', at, 1, 'linear');
    parts.lgBlocks.forEach((b, i) => { put('block' + i, 'lg-cut', at, 1, 'linear'); });
    if (parts.lgLogos) put('logos', 'lg-cut', at, 1, 'linear');
    if (parts.lgOther) put('other', 'lg-cut', at, 1, 'linear');
    at = cross * 0.82;
  } else {
    if (parts.lgIcon) { put('icon', 'lg-grow', 0, block); at = block * 0.45; }
    parts.lgBlocks.forEach((b, i) => { put('block' + i, FROM[b.from] || FROM.left, i * gap, block); });
    if (parts.lgBlocks.length) at = (parts.lgBlocks.length - 1) * gap + block * 0.5;
    if (parts.lgPic) { put('pic', 'lg-settle', at * 0.5, block * 1.6); at += block * 0.25; }
    const frames = arrive === 'rise' ? 'lg-lift' : arrive === 'uncover' ? 'lg-wipe-left' : 'lg-appear';
    const each = arrive === 'uncover' ? block * 1.15 : block;
    ['logos', 'other'].forEach((name) => {
      const g = parts[name === 'logos' ? 'lgLogos' : 'lgOther'];
      if (!g) return;
      g.row.forEach((r, i) => {
        put(name + i, r.joint ? 'lg-fade' : frames, at, r.joint ? unit : each);
        at += r.joint ? gap : gap * 2;
      });
    });
    at += each * 0.5;
  }
  if (parts.lgLine) { put('line', 'lg-rise', at, block * 0.9); at += gap * 2; }
  if (parts.lgLink) put('link', 'lg-fade', at, unit);
  const out = leave ? Math.round(block * 0.9 + gap * 3) : 0;
  return { steps: steps, end: Math.round(end), holdMs: Math.round(holdMs), outMs: out, unit: unit, gap: gap, ease: ease, clip: Math.round(end + holdMs + out) };
}
// lg-timing-end

function onInit(ctx) { _theme = null; return render(ctx); }
function onInput(ctx) {
  if (ctx.id === '__tokens') _theme = null;
  return render(ctx);
}
