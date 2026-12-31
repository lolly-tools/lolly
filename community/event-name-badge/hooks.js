// SPDX-License-Identifier: MPL-2.0
// Badges: an event badge or pass, its back, a door sign, or a card that says someone is
// speaking, still or moving.
//
// 1. WHO COMES FIRST. A badge is read from across a room, so the name is set as large as
//    its place allows, and the first name larger than the last.
//
// 2. ROLES. There are more roles than a design system has colours, so a role takes the
//    colour of its group: the host team, people on stage, companies, and guests. Marks
//    beside the word tell the roles in a group apart, so colour is never the only sign.
//
// 3. The frame is worked out here, in percent of the canvas, for its shape and size. Each
//    part knows the colour under it. The template's script fits the words to their places.
//
// Nothing here touches the page, so the hooks can run in a Worker.

const PIECES = { badge: 1, door: 1, speaker: 1 };
const LOOKS = { classic: 1, panels: 1, signal: 1, orbit: 1 };
const FIRST_SIZE = { badge: '4x6in', door: 'a5land', speaker: 's45' };
const SIZES = {
  badge: ['a7', '3x4in', 'a6', '4x6in', '4x3in', 'a6land', '6x4in', 'card', 'cardland'],
  door: ['a5land', 'a4land', 'a5', 'strip'],
  speaker: ['s45', 's11', 's169', 's916'],
};
// group: who they are with. marks: how many bars stand beside the word.
const ROLES = {
  attendee: { label: 'Attendee', group: 'guest', marks: 0 },
  vip: { label: 'VIP', group: 'guest', marks: 1 },
  press: { label: 'Press', group: 'guest', marks: 2 },
  visitor: { label: 'Visitor', group: 'guest', marks: 3 },
  speaker: { label: 'Speaker', group: 'stage', marks: 0 },
  presenter: { label: 'Presenter', group: 'stage', marks: 1 },
  partner: { label: 'Partner', group: 'company', marks: 0 },
  sponsor: { label: 'Sponsor', group: 'company', marks: 1 },
  exhibitor: { label: 'Exhibitor', group: 'company', marks: 2 },
  contractor: { label: 'Contractor', group: 'company', marks: 3 },
  staff: { label: 'Staff', group: 'host', marks: 0 },
  organizer: { label: 'Organizer', group: 'host', marks: 1 },
  volunteer: { label: 'Volunteer', group: 'host', marks: 2 },
};
const FROM = { left: 'eb-wipe-left', right: 'eb-wipe-right', up: 'eb-wipe-up', down: 'eb-wipe-down' };

function own(table, key) { return Object.hasOwn(table, key); }
function pick(table, key, fallback) { return typeof key === 'string' && own(table, key) ? key : fallback; }
function str(v) { return typeof v === 'string' ? v.trim() : ''; }
function on(v) { return v === true || v === 'true'; }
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

const _texts = new Map();

// The source of an SVG, or '' for anything else. A failed read is not remembered.
async function svgText(asset) {
  const key = asset.id || asset.url;
  if (_texts.has(key)) return _texts.get(key);
  if (!host.assets || !host.assets.bytes || !(asset.format === 'svg' || /^data:image\/svg|\.svg(?:[?#]|$)/.test(asset.url))) return '';
  try {
    const text = new TextDecoder().decode(await host.assets.bytes(asset.url));
    if (_texts.size > 24) _texts.clear();
    _texts.set(key, text);
    return text;
  } catch { return ''; }
}

// Width over height, from the record or the root of an SVG. 0 when neither states one.
async function aspectOf(asset) {
  if (!asset || !asset.url) return 0;
  if (asset.width > 0 && asset.height > 0) return asset.width / asset.height;
  const root = /<svg\b[^>]*>/i.exec(await svgText(asset)), tag = root ? root[0] : '';
  const box = /\sviewBox\s*=\s*["']\s*[-\d.eE+]+[\s,]+[-\d.eE+]+[\s,]+([\d.eE+]+)[\s,]+([\d.eE+]+)/i.exec(tag);
  const w = /\swidth\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag), h = /\sheight\s*=\s*["']([\d.]+)(?:px)?["']/i.exec(tag);
  const a = box ? Number(box[1]) / Number(box[2]) : w && h ? Number(w[1]) / Number(h[1]) : 0;
  return Number.isFinite(a) && a > 0 ? a : 0;
}
// === /lolly:shared brand-frame ===

// ── the frame ───────────────────────────────────────────────────────────────

// The colour of a role's group on this card. A colour that would vanish into the card
// moves to the next one that shows.
function roleColour(group, card, t) {
  const tint = mix(t.surface, t.lead, 0.2);
  const order = {
    stage: [t.lead, t.partner, t.surface],
    company: [t.partner, mix(t.lead, t.surface, 0.45), t.lead],
    host: [t.text, t.surface, t.lead],
    guest: [tint, mix(t.surface, t.text, 0.16), t.partner],
  }[group];
  return order.find((c) => contrast(c, card) >= 1.3) || readable([t.lead, t.partner, t.text, t.surface], card, 1.3);
}

// A badge, its back, or a door sign, in px of the canvas. `words` is the main group.
function cardFrame(look, W, H, c, has) {
  const u = Math.min(W, H) / 100, m = 7 * u, wide = W > H * 1.02;
  const out = { blocks: [], rings: [], photo: null, logo: null, event: null, words: null, role: null, qr: null };
  const top = has.slot && !wide ? 11 * u : has.slot ? 9 * u : 0, q = (wide ? 27 : 30) * u * (has.back ? 1.35 : 1);
  function block(x, y, w, h, fill, from, r) { out.blocks.push({ x: x, y: y, w: w, h: h, fill: fill, from: from, r: r || '' }); }
  const band = (wide ? 17 : 15) * u * (has.sign ? 1.6 : 1);

  if (look === 'panels') {
    if (wide) {
      const side = W * (has.photo ? 0.36 : 0.3), foot = H - band;
      if (has.photo) out.photo = { x: 0, y: 0, w: side, h: H };
      else { block(0, 0, side, H * 0.6, c.role, 'down'); block(0, H * 0.6, side, H * 0.4, c.two, 'up'); block(side - side * 0.34, H * 0.6, side * 0.34, H * 0.17, c.three, 'right'); }
      const x = side + m, r = has.qr ? q + 0.6 * m : 0;
      if (has.photo) out.logo = { x: x, y: top + m, w: (W - x - m) * 0.5, h: 12 * u, a: 'start', on: c.card };
      else out.logo = { x: m * 0.9, y: top + m, w: side - 1.8 * m, h: H * 0.6 - top - 2 * m, a: 'center', on: c.role, upright: true };
      if (has.event) out.event = has.photo ? { x: x + (W - x - m) * 0.54, y: top + m, w: (W - x - m) * 0.46, h: 12 * u, max: 3.8, a: 'right', v: 'middle', on: c.card } : { x: x, y: top + m * 0.9, w: W - x - m, h: 7 * u, max: 4, v: 'middle', on: c.card };
      const y0 = top + m + (has.photo ? 16 : has.event ? 10 : 0) * u;
      out.words = { x: x, y: y0, w: W - x - m, h: foot - 3 * u - y0, v: 'middle', on: c.card };
      block(side, foot, W - side, band, c.role, 'left');
      out.role = { x: x, y: foot, w: W - x - m - r, h: band, on: c.role };
      if (has.qr) { out.qr = { x: W - m * 0.6 - q, y: H - m * 0.6 - q, w: q, h: q }; out.words.w -= q + 0.4 * m; }
    } else {
      const head = top + H * (has.photo ? 0.36 : 0.24), split = W * (has.photo ? 0.46 : 0.66), foot = H - band;
      block(0, 0, split, head, c.role, 'left');
      if (has.photo) out.photo = { x: split, y: 0, w: W - split, h: head };
      else { block(split, 0, W - split, head * 0.58, c.two, 'right'); block(split, head * 0.58, (W - split) * 0.5, head * 0.42, c.three, 'up'); }
      out.logo = { x: m, y: top + m, w: split - 2 * m, h: head - top - 2 * m - (has.event ? 11 * u : 0), a: 'start', v: 'top', on: c.role, upright: has.photo };
      if (has.event) out.event = { x: m, y: head - m - 9 * u, w: split - 1.6 * m, h: 9 * u, max: 4, v: 'bottom', on: c.role };
      const low = has.qr ? H - q - m * 0.6 : foot;
      out.words = { x: m, y: head + 5 * u, w: W - 2 * m, h: Math.min(foot, low) - 3 * u - head - 5 * u, v: 'middle', on: c.card };
      block(0, foot, W, band, c.role, 'left');
      out.role = { x: m, y: foot, w: W - 2 * m - (has.qr ? q : 0), h: band, on: c.role };
      if (has.qr) out.qr = { x: W - m * 0.6 - q, y: H - m * 0.6 - q, w: q, h: q };
    }
    return out;
  }

  if (look === 'signal') {
    const edge = top + H * (wide ? 0.3 : has.photo ? 0.33 : 0.25), bar = 4 * u;
    // Three runs of the same bar, long, short, long, then the field they belong to.
    block(0, edge - bar * 1.9, W * 0.62, bar, c.role, 'left'); block(W * 0.66, edge - bar * 1.9, W * 0.11, bar, c.role, 'left'); block(W * 0.81, edge - bar * 1.9, W * 0.19, bar, c.role, 'left');
    block(0, edge, W, H - edge, c.role, 'up');
    const lh = edge - bar * 1.9 - top - m * 1.4, pw = has.photo ? (wide ? 0.26 * W : 0.42 * W) : 0;
    out.logo = { x: m, y: top + m * 0.8, w: W * (pw && !wide ? 0.41 : has.event || pw ? 0.43 : 0.7), h: Math.min(lh, 15 * u), a: 'start', on: c.card };
    if (has.event) out.event = pw && !wide ? { x: m, y: top + m * 0.8 + 16 * u, w: W * 0.42, h: Math.max(6 * u, lh - 17 * u), max: 4, v: 'top', on: c.card } : { x: W * 0.52, y: top + m * 0.8, w: W * 0.48 - m, h: Math.min(lh, 15 * u), max: 4, a: 'right', v: 'middle', on: c.card };
    const foot = H - m * 0.7 - (has.sign ? 19 : 12) * u;
    if (has.photo) out.photo = wide ? { x: W - m - pw, y: edge + m * 0.7, w: pw, h: H - edge - m * 1.4 } : { x: W - m - pw, y: top + m * 0.8, w: pw, h: edge - top - m * 0.8 + 9 * u };
    const right = wide && pw ? pw + m : 0;
    out.words = { x: m, y: edge + (has.photo && !wide ? 13 : 5) * u, w: W - 2 * m - right, h: foot - 3 * u - edge - (has.photo && !wide ? 13 : 5) * u, v: 'top', on: c.role };
    out.role = { x: m, y: foot, w: W - 2 * m - right - (has.qr ? q : 0), h: H - m * 0.7 - foot, on: c.role };
    if (has.qr) {
      out.qr = { x: W - m * 0.7 - q - right, y: H - m * 0.7 - q, w: q, h: q };
      if (wide) out.words.w -= q; else out.words.h = Math.min(out.words.h, out.qr.y - 2 * u - out.words.y);
    }
    return out;
  }

  const orbit = look === 'orbit', foot = H - band;
  // On an upright badge the photo sits beside the logo, so the name keeps the full width.
  const beside = has.photo && !wide, d = Math.min(40 * u, (H - m - band - top) * 0.3);
  if (orbit) {
    const cx = beside ? W - m * 1.7 - d / 2 : W, cy = beside ? top + m * 1.7 + d / 2 : 0, reach = beside ? d / 2 : (wide ? 26 : 30) * u;
    out.rings.push({ cx: cx, cy: cy, r: reach + 7.5 * u, t: 4.5 * u, fill: c.role }, { cx: cx, cy: cy, r: reach + 13 * u, t: 0.9 * u, fill: c.role });
    const h = band * 0.78;
    block(m, H - m - h, has.qr ? W - 2 * m - q - 0.5 * m : W - 2 * m, h, c.role, 'left', 'round');
    out.role = { x: m + h * 0.5, y: H - m - h, w: (has.qr ? W - 2 * m - q - 0.5 * m : W - 2 * m) - h, h: h, on: c.role };
  } else {
    block(0, foot, W, band, c.role, 'left');
    out.role = { x: m, y: foot, w: W - 2 * m - (has.qr ? q : 0), h: band, on: c.role };
  }
  const floor = orbit ? H - m - band * 0.78 : foot;
  const clear = beside ? (orbit ? 0.33 : 0.48) : orbit ? (has.event && wide ? 0.33 : 0.52) : has.event && wide ? 0.46 : 0.62;
  out.logo = { x: m, y: top + m, w: W * clear - m, h: (wide ? 14 : 13) * u, a: 'start', on: c.card };
  let y = top + m + (wide ? 18 : 17) * u;
  if (has.event) {
    if (wide && !orbit) out.event = { x: W * 0.54, y: top + m, w: W * 0.46 - m, h: 14 * u, max: 4.2, a: 'right', v: 'middle', on: c.card };
    else if (wide) out.event = { x: W * 0.36, y: top + m, w: W * 0.64 - 43 * u, h: 14 * u, max: 4.2, v: 'middle', on: c.card };
    else { const h = (beside ? 14 : 9) * u; out.event = { x: m, y: y - 2 * u, w: W * clear - m, h: h, max: 4, v: 'top', on: c.card }; y += h; }
  }
  let x = m;
  if (has.photo) {
    if (wide) { const ph = floor - y - 5 * u, pw = orbit ? Math.min(ph, W * 0.32) : Math.min(ph * 0.82, W * 0.3); out.photo = { x: m, y: y + 1 * u, w: pw, h: orbit ? pw : ph, round: orbit }; x = m + pw + 5 * u; }
    else if (orbit) { out.photo = { x: W - m * 1.7 - d, y: top + m * 1.7, w: d, h: d, round: true }; y = Math.max(y, top + m * 1.7 + d + 13 * u); }
    else { out.photo = { x: W * 0.54, y: top + m, w: W * 0.46 - m, h: 46 * u }; y = Math.max(y, top + m + 48 * u); }
  }
  const low = has.qr ? H - q - m * (orbit ? 1 : 0.6) : floor;
  if (has.qr) out.qr = { x: W - q - m * (orbit ? 1 : 0.6), y: low, w: q, h: q };
  out.words = { x: x, y: y + 2 * u, w: W - x - m - (wide && has.qr ? q + 0.3 * m : 0), h: (wide ? floor : Math.min(floor, low)) - 3 * u - y - 2 * u, v: 'middle', on: c.card };
  return out;
}

// The card that says someone is speaking, for a feed or a story.
function speakerFrame(look, W, H, c, has) {
  const u = Math.min(W, H) / 100, m = 7 * u, wide = W / H > 1.2, story = H / W > 1.5, square = !wide && H / W < 1.15;
  const out = { blocks: [], rings: [], photo: null, logo: null, event: null, words: null, role: null, qr: null };
  function block(x, y, w, h, fill, from) { out.blocks.push({ x: x, y: y, w: w, h: h, fill: fill, from: from, r: '' }); }
  const base = story ? H * 0.08 : 0;
  if (look === 'panels') {
    if (wide) {
      const x = W * 0.58, y = H * 0.7;
      if (has.photo) out.photo = { x: x, y: 0, w: W - x, h: y }; else { block(x, 0, W - x, y, c.two, 'down'); block(W * 0.82, y * 0.52, W * 0.18, y * 0.48, c.three, 'right'); }
      block(x, y, W - x, H - y, c.role, 'up'); block(x - W * 0.07, y, W * 0.07, H - y, c.two, 'left');
      out.logo = { x: m, y: m, w: W * 0.24, h: 10 * u, a: 'start', on: c.card };
      out.words = { x: m, y: m + 16 * u, w: x - W * 0.07 - 1.4 * m, h: H - 2 * m - 16 * u, v: 'bottom', on: c.card };
      out.event = { x: x + m, y: y + m * 0.7, w: W - x - 2 * m, h: H - y - m * 1.4, max: 6, v: 'middle', on: c.role };
    } else {
      const head = H * (has.photo ? (story ? 0.44 : 0.4) : story ? 0.3 : 0.27), split = W * 0.32, foot = H * (story ? 0.82 : 0.84);
      if (has.photo) {
        block(0, 0, split, head * 0.62, c.role, 'left'); block(0, head * 0.62, split, head * 0.38, c.two, 'up');
        out.photo = { x: split, y: 0, w: W - split, h: head };
      } else { block(0, 0, split, head, c.role, 'left'); block(split, 0, W - split, head * 0.6, c.two, 'right'); block(split, head * 0.6, (W - split) * 0.5, head * 0.4, c.three, 'up'); }
      out.logo = { x: m * 0.8, y: base + m, w: split - 1.6 * m, h: 13 * u, a: 'start', v: 'top', on: c.role, upright: true };
      block(0, foot, W * 0.78, H - foot, c.role, 'left'); block(W * 0.78, foot, W * 0.22, (H - foot) * 0.55, c.two, 'right');
      out.words = { x: m, y: head + 5 * u, w: W - 2 * m, h: foot - head - 9 * u, v: 'middle', on: c.card };
      out.event = { x: m, y: foot + 2 * u, w: W * 0.78 - 1.7 * m, h: H - foot - 4 * u - base * 0.5, max: 5, v: 'middle', on: c.role };
    }
    return out;
  }
  if (look === 'signal') {
    // The field covers the card. The bars run into the picture.
    block(0, 0, W, H, c.role, 'left');
    const bar = 3.4 * u;
    if (wide) {
      const x = W * 0.6;
      if (has.photo) out.photo = { x: x, y: 0, w: W - x, h: H };
      [0, 1, 2].forEach((i) => { block(x - bar * 2, H * [0.1, 0.36, 0.47][i], bar, H * [0.22, 0.07, 0.43][i], c.two, 'down'); });
      out.logo = { x: m, y: m, w: W * 0.24, h: 10 * u, a: 'start', on: c.role };
      out.words = { x: m, y: m + 14 * u, w: x - bar * 2 - 2 * m, h: H - 2 * m - 28 * u, v: 'middle', on: c.role };
      out.event = { x: m, y: H - m - 11 * u, w: x - bar * 2 - 2 * m, h: 11 * u, max: 4.6, v: 'bottom', on: c.role };
    } else {
      const head = has.photo ? H * (story ? 0.46 : square ? 0.33 : 0.4) : base + m * 0.6;
      if (has.photo) out.photo = { x: 0, y: 0, w: W, h: head };
      block(0, head + bar, W * 0.62, bar, c.two, 'left'); block(W * 0.66, head + bar, W * 0.11, bar, c.two, 'left'); block(W * 0.81, head + bar, W * 0.19, bar, c.two, 'left');
      const y = head + bar * 2 + 5 * u, foot = H - m - 12 * u - base;
      out.words = { x: m, y: y, w: W - 2 * m, h: foot - 4 * u - y, v: 'top', on: c.role };
      out.event = { x: m, y: foot, w: W * 0.56, h: 12 * u, max: 4.6, v: 'bottom', on: c.role };
      out.logo = { x: W * 0.66, y: foot, w: W * 0.34 - m, h: 12 * u, a: 'right', v: 'bottom', on: c.role };
    }
    return out;
  }
  const orbit = look === 'orbit';
  if (wide) {
    const d = orbit ? H * 0.62 : 0, x = orbit ? W - m - d : W * 0.62;
    if (orbit) out.rings.push({ cx: x + d / 2, cy: H * 0.46, r: d * 0.66, t: 5 * u, fill: c.role }, { cx: x + d / 2, cy: H * 0.46, r: d * 0.79, t: 1 * u, fill: c.role });
    if (has.photo) out.photo = orbit ? { x: x, y: H * 0.46 - d / 2, w: d, h: d, round: true } : { x: x, y: m, w: W - x - m, h: H - 2 * m };
    else if (orbit) block(x, H * 0.46 - d / 2, d, d, c.two, 'up'), out.blocks[out.blocks.length - 1].r = 'round';
    else block(x, m, W - x - m, H - 2 * m, c.role, 'up');
    const right = orbit ? x - d * 0.36 : x;
    out.logo = { x: m, y: m, w: W * 0.24, h: 10 * u, a: 'start', on: c.card };
    out.words = { x: m, y: m + 14 * u, w: right - 2 * m, h: H - 2 * m - 28 * u, v: 'middle', on: c.card };
    out.event = { x: m, y: H - m - 11 * u, w: right - 2 * m, h: 11 * u, max: 4.6, v: 'bottom', on: c.card };
  } else {
    const head = base + m + 13 * u, d = orbit ? Math.min(W * 0.46, H * 0.34) * (has.photo ? 1 : 0.55) : 0, ph = has.photo ? H * (story ? 0.36 : 0.32) : 5 * u;
    out.logo = { x: m, y: base + m, w: orbit ? W * 0.27 : W * 0.42, h: 9 * u, a: 'start', on: c.card };
    const px = orbit ? W - m * (has.photo ? 0.4 : 1.6) - d : m, py = orbit ? base + m * 1.6 : head, bottom = py + (orbit ? d * 1.22 : ph);
    if (orbit) out.rings.push({ cx: px + d / 2, cy: py + d / 2, r: d * 0.66, t: 5 * u, fill: c.role }, { cx: px + d / 2, cy: py + d / 2, r: d * 0.79, t: 1 * u, fill: c.role });
    if (has.photo) out.photo = orbit ? { x: px, y: py, w: d, h: d, round: true } : { x: m, y: py, w: W - 2 * m, h: ph };
    else if (orbit) block(px, py, d, d, c.two, 'up'), out.blocks[out.blocks.length - 1].r = 'round';
    else block(m, py, W - 2 * m, ph, c.role, 'left');
    // Where and when go in the space the picture leaves, so the words keep theirs.
    const aside = orbit && has.photo && !story ? { x: m, y: base + m + 13 * u, w: px - d * 0.32 - m, h: bottom - base - m - 15 * u, max: 4.2, v: 'top' }
      : square && !orbit ? { x: W * 0.5, y: base + m, w: W * 0.5 - m, h: 9 * u, max: 4, a: 'right', v: 'middle' } : null;
    const foot = aside ? H - m - base : H - m - 15 * u - base;
    out.words = { x: m, y: bottom + 4 * u, w: W - 2 * m, h: foot - bottom - 4 * u, v: 'middle', on: c.card };
    out.event = Object.assign({ on: c.card }, aside || { x: m, y: H - m - 11 * u - base, w: W - 2 * m, h: 11 * u, max: 4.6, v: 'bottom' });
  }
  return out;
}

// ── the piece ───────────────────────────────────────────────────────────────

function values(model) {
  const o = {};
  (model || []).forEach((i) => { o[i.id] = i.value; });
  return o;
}

let _warned = false;

async function render(ctx) {
  const v = values(ctx.model), t = await readTheme();
  const canvas = ctx.canvasSize && ctx.canvasSize.width > 0 && ctx.canvasSize.height > 0 ? ctx.canvasSize : { width: 1200, height: 1800 };
  const W = canvas.width, H = canvas.height, u = Math.min(W, H) / 100;
  const piece = pick(PIECES, v.piece, 'badge'), look = pick(LOOKS, v.eventLook, 'classic');
  const speaker = piece === 'speaker', back = piece === 'badge' && v.side === 'back', see = on(v.transparentBg);
  const card = hex(v.background) || t.text;
  const status = v.status === 'none' ? null : ROLES[pick(ROLES, v.status, 'attendee')];
  const group = speaker || piece === 'door' ? 'stage' : status ? status.group : 'host';
  const role = hex(v.roleColor) || roleColour(group, card, t);
  // The two smaller blocks beside the role's colour, each apart from the card and the role.
  const others = [t.partner, t.lead, t.text, t.surface, mix(role, t.surface, 0.5), mix(role, t.text, 0.4)];
  const two = others.find((c) => contrast(c, card) >= 1.25 && contrast(c, role) >= 1.25) || mix(role, card, 0.5);
  const three = others.find((c) => c !== two && contrast(c, card) >= 1.2 && contrast(c, role) >= 1.2 && contrast(c, two) >= 1.2) || mix(two, card, 0.45);

  const first = str(v.firstname), last = str(v.lastname), place = str(v.place), event = str(v.eventName), when = str(v.when);
  const photo = !back && !!(v.headshot && v.headshot.url), qr = !speaker && on(v.showQr) && !!str(v.url);
  const slot = piece === 'badge' && (v.hole === 'one' || v.hole === 'two') ? v.hole : '';
  const roleText = piece === 'door' ? (first || last ? place : event) : back ? (event || when) : status ? status.label : '';
  const c = { card: card, role: role, two: two, three: three };
  const has = { photo: photo, qr: qr, event: !!event && !back && !(piece === 'door' && !first && !last), slot: !!slot, back: back, sign: piece === 'door' };
  const f = speaker ? speakerFrame(look, W, H, c, has) : cardFrame(look, W, H, c, has);

  function place4(b) { return 'left:' + pct(b.x, W) + ';top:' + pct(b.y, H) + ';width:' + pct(b.w, W) + ';height:' + pct(b.h, H); }
  const V = { top: 'flex-start', middle: 'center', bottom: 'flex-end' }, A = { start: 'flex-start', center: 'center', right: 'flex-end' };
  function words(b, max) { return place4(b) + ';color:' + inkOn(b.on, t) + ';--max:' + max + ';justify-content:' + (V[b.v] || 'flex-start') + ';text-align:' + (b.a === 'right' ? 'end' : 'start'); }

  const out = { ebBlocks: [], ebRings: [], ebPhoto: null, ebLogo: null, ebEvent: null, ebWords: null, ebRole: null, ebQr: null };
  out.ebBlocks = f.blocks.map((b) => ({ style: place4(b) + ';background:' + b.fill + (b.r ? ';border-radius:' + (Math.min(b.w, b.h) / 2 / u).toFixed(2) + 'cqmin' : ''), from: b.from }));
  out.ebRings = f.rings.map((r) => ({ style: place4({ x: r.cx - r.r, y: r.cy - r.r, w: 2 * r.r, h: 2 * r.r }) + ';border:' + (r.t / u).toFixed(2) + 'cqmin solid ' + r.fill }));
  if (f.photo && photo) out.ebPhoto = { style: place4(f.photo) + (f.photo.round ? ';border-radius:50%' : ''), round: !!f.photo.round };

  // The logo: the event's own where one is given, else the design system's for that ground.
  const custom = v.eventLogo && v.eventLogo.url ? v.eventLogo : null;
  const asset = custom || await brandLogo(f.logo.on, t, { shape: f.logo.upright ? 'upright' : 'wide' });
  if (asset) {
    const a = (await aspectOf(asset)) || 2.6, h = Math.min(f.logo.h, f.logo.w / a, (speaker ? 15 : 13) * u * (a < 1.6 ? 1.5 : 1)), w = h * a;
    const x = f.logo.x + (f.logo.a === 'right' ? f.logo.w - w : f.logo.a === 'center' ? (f.logo.w - w) / 2 : 0);
    const y = f.logo.y + (f.logo.v === 'top' ? 0 : f.logo.v === 'bottom' ? f.logo.h - h : (f.logo.h - h) / 2);
    out.ebLogo = { url: asset.url, style: place4({ x: x, y: y, w: w, h: h }) };
  }
  const missing = !asset;
  if (missing && !_warned && host.log) host.log('warn', 'A logo for this background is unavailable in the active design system. Add a matching mark in Logos, or choose an event logo.');
  _warned = missing;

  if (f.event && (event || when)) out.ebEvent = { style: words(f.event, f.event.max), name: event, when: when };
  if (f.role && roleText) out.ebRole = { style: words(Object.assign({ v: 'middle' }, f.role), (f.role.h / u * 0.56).toFixed(2)), text: roleText, marks: piece === 'badge' && !back && status ? new Array(status.marks).fill(0).map((_, i) => ({ i: i })) : [] };
  if (f.qr) out.ebQr = { style: place4(f.qr) };

  const details = (Array.isArray(v.details) ? v.details : []).filter((r) => r && (str(r.label) || str(r.value))).slice(0, 8).map((r) => ({ label: str(r.label), value: str(r.value) }));
  const tracks = back || speaker ? [] : (Array.isArray(v.tracks) ? v.tracks : []).filter((r) => r && str(r.label)).slice(0, 8).map((r) => {
    const own = hex(r.color), ink = inkOn(f.words.on, t);
    return { label: str(r.label), style: own ? 'background:' + own + ';border-color:' + own + ';color:' + inkOn(own, t) : 'border-color:' + ink + ';color:' + ink };
  });
  const named = !back && !!(first || last);
  // A door sign with nobody on it is a sign for the room.
  const lines = back ? str(v.backText).split(/\r?\n/) : piece === 'door' && !named && place ? [place] : [];
  const talk = speaker ? str(v.talk) : '', both = speaker || W > H * 2.2;
  const g = {
    intro: speaker ? str(v.intro) : '',
    talk: talk,
    who: named ? { line: talk || both ? [first, last].filter(Boolean).join(' ') : '', first: first || last, last: first ? last : '', pronouns: str(v.pronouns) } : null,
    title: back ? '' : str(v.jobTitle), company: back ? '' : str(v.company),
    heading: lines.length ? lines[0].trim() : '',
    rest: lines.slice(1).map((s) => s.trim()).filter(Boolean).map((s) => ({ text: s })),
    tracks: tracks, details: speaker ? [] : details,
  };
  // One thing leads: the talk, the heading, or the name. The rest is set from the base size.
  const lead = g.talk ? 'talk' : g.heading ? 'heading' : 'who';
  const base = speaker ? (H / W > 1.5 ? 4.8 : 4.1) : piece === 'door' ? 7 : back ? 4.6 : 5;
  const most = lead === 'talk' ? 13 : lead === 'heading' ? (back ? 12 : 26) : speaker ? 17 : piece === 'door' ? 30 : 36;
  g.className = 'eb-lead-' + lead;
  g.style = words(f.words, base) + ';--most:' + most + ';--name-weight:' + Math.min(900, Math.max(100, Number(v.nameWeight) || 600));
  g.job = g.title || g.company ? { title: g.title, company: g.company } : null;
  if (g.intro || g.talk || g.who || g.job || g.heading || g.rest.length || tracks.length || g.details.length) out.ebWords = g;

  const arrive = speaker && v.arrive === 'build', holdMs = Math.min(12, Math.max(0.5, Number(v.hold) || 2)) * 1000;
  const motion = arrive ? timing(out, t, holdMs) : null;
  const patch = {};
  // A size that belongs to another piece is replaced when the piece changes.
  if (ctx.id === 'piece' && !SIZES[piece].includes(v.size)) patch.size = FIRST_SIZE[piece];
  return Object.assign(patch, out, {
    ebClass: 'eb-' + piece + ' eb-look-' + look + (W > H ? ' eb-wide' : ''),
    ebStyle: 'background:' + (see ? 'transparent' : card) + ';color:' + inkOn(card, t) + ';--event-weight:' + (Math.min(900, Math.max(100, Number(v.eventWeight) || 600))),
    ebSlots: slot === 'one' ? [{ style: 'left:' + pct(W / 2 - 8 * u, W) + ';width:' + pct(16 * u, W) }] : slot === 'two' ? [{ style: 'left:' + pct(9 * u, W) + ';width:' + pct(13 * u, W) }, { style: 'right:' + pct(9 * u, W) + ';width:' + pct(13 * u, W) }] : [],
    ebHasMotion: !!motion,
    ebClipMs: motion ? motion.clip : 0,
    ebMotionJson: motion ? JSON.stringify(motion) : '',
  });
}

// When each part starts, in ms. The ground is built first, then the picture, the words from
// the top down, and last where and when. Every part ends at its finished place.
function timing(parts, t, holdMs) {
  const unit = t.short || 420, block = t.long || 760, gap = Math.round(unit * 0.24), ease = t.ease || 'cubic-bezier(0.2,0,0,1)';
  const steps = {};
  let at = 0, end = 0;
  function put(name, frames, start, ms) {
    steps[name] = frames + ' ' + Math.round(ms) + 'ms ' + ease + ' ' + Math.round(start) + 'ms';
    end = Math.max(end, start + ms);
  }
  parts.ebBlocks.forEach((b, i) => { put('block' + i, FROM[b.from] || FROM.left, i * gap, block); });
  if (parts.ebBlocks.length) at = (parts.ebBlocks.length - 1) * gap + block * 0.4;
  if (parts.ebPhoto) { put('photo', parts.ebPhoto.round ? 'eb-grow' : 'eb-settle', at * 0.5, block * 1.5); at += block * 0.2; }
  parts.ebRings.forEach((r, i) => { put('ring' + i, 'eb-grow', at + i * gap, block); });
  if (parts.ebLogo) put('logo', 'eb-fade', at, unit);
  ['intro', 'talk', 'who', 'job'].forEach((name) => { put(name, 'eb-rise', at, block * 0.9); at += gap * 2; });
  put('event', 'eb-fade', at, unit);
  return { steps: steps, end: Math.round(end), clip: Math.round(end + holdMs) };
}

function onInit(ctx) { _theme = null; return render(ctx); }
function onInput(ctx) {
  if (ctx.id === '__tokens') _theme = null;
  return render(ctx);
}
