// SPDX-License-Identifier: MPL-2.0
// What a tool needs to place a design system's logo and colours in a frame of its own.
// === lolly:shared brand-frame - canonical source; edit here and run pnpm run sync:shared ===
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
