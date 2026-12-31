/* global host */
/**
 * Dynamic Layout (community/dynamic-layout) - hooks.
 *
 * One message, eight arrangements. `place()` works out where every part goes for the
 * canvas it is given, as plain rectangles, so the layout is the same in a browser, in a
 * render without one and in a test. The template only fits the type inside its boxes.
 *
 * Colours come from the active design system. Every text colour is measured against the
 * ground it sits on, so a new brand or colourway never has to be tuned by hand.
 *
 * No imports, no DOM globals; runs the same in the page and in a Worker.
 */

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

const ARRANGEMENTS = { auto: 1, panels: 1, poster: 1, picture: 1, editorial: 1, blocks: 1, framed: 1, layered: 1, centred: 1 };
const MOTIONS = { none: 1, build: 1, headline: 1, rearrange: 1 };
// The two arrangements a rearranging piece passes through on its way to the chosen one.
const VIA = {
  panels: ['poster', 'blocks'], poster: ['blocks', 'framed'], picture: ['framed', 'blocks'], editorial: ['blocks', 'poster'],
  blocks: ['framed', 'poster'], framed: ['poster', 'blocks'], layered: ['blocks', 'framed'], centred: ['poster', 'blocks'],
};
const CORNERS = { 'top-left': 1, 'top-right': 1, 'bottom-left': 1, 'bottom-right': 1 };

// The two grounds saved documents may still name that no design system token describes.
const SAVED_GROUNDS = {
  midnight: { ground: '#192072', ink: '#ffffff', block: '#0e1345' },
  persimmon: { ground: '#8a3410', ink: '#ffffff', block: '#6d290c' },
};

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

async function readTheme() {
  const t = { lead: '', onLead: '', partner: '', surface: '', text: '', short: 0, long: 0, ease: '' };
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
  }
  t.lead = t.lead || '#2563eb';
  t.surface = t.surface || '#ffffff';
  t.text = t.text || '#17232b';
  t.onLead = t.onLead || readable([t.surface, t.text], t.lead, 4.5);
  t.partner = t.partner || mix(t.lead, t.text, 0.5);
  return t;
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

// The ground, and three blocks that sit on it, each with the ink that reads on it.
function palette(theme, t) {
  const saved = SAVED_GROUNDS[theme];
  let ground, one, two, three;
  if (saved) {
    ground = saved.ground; one = saved.block; two = saved.ink; three = mix(saved.ground, saved.ink, 0.16);
  } else if (theme === 'lead') {
    ground = t.lead; one = t.text; two = t.surface; three = mix(t.lead, t.text, 0.2);
  } else if (theme === 'ink') {
    ground = t.text; one = t.lead; two = t.partner; three = mix(t.text, t.lead, 0.26);
  } else if (theme === 'tint') {
    ground = mix(t.surface, t.lead, 0.14); one = t.lead; two = t.text; three = mix(t.surface, t.lead, 0.34);
  } else {
    ground = t.surface; one = t.lead; two = t.text; three = mix(t.surface, t.lead, 0.2);
  }
  // A block that vanishes into the ground is no block. Step it towards the text instead.
  function apart(c) { return contrast(c, ground) >= 1.25 ? c : mix(ground, ink(ground, t.text), 0.22); }
  if (!saved) one = apart(one);
  two = apart(two);
  function ink(on, first) { return readable([first, t.text, t.surface, t.onLead, '#111111', '#ffffff'], on, 4.5); }
  return {
    ground: ground, ink: saved ? saved.ink : ink(ground, theme === 'lead' ? t.onLead : theme === 'ink' ? t.surface : t.text),
    one: one, onOne: ink(one, one === t.lead ? t.onLead : t.surface),
    two: two, onTwo: ink(two, t.surface),
    three: three, onThree: ink(three, t.text),
    tone: mix(ground, saved ? saved.ink : ink(ground, t.text), 0.08), bold: theme === 'lead' ? two : one,
    accent: readable([t.lead, t.partner, t.surface, t.text], ground, 3),
  };
}

// ── arrangement ─────────────────────────────────────────────────────────────

function shapeOf(w, h) {
  const a = w / h;
  return a >= 2.6 ? 'strip' : a >= 1.2 ? 'wide' : a >= 0.85 ? 'square' : 'tall';
}

// What suits the words and the canvas, when nobody has chosen.
function chooseArrangement(has, shape) {
  if (shape === 'strip') return 'panels';
  if (has.pic && has.chars > 180) return 'editorial';
  if (has.pic) return shape === 'wide' ? 'layered' : 'picture';
  if (has.chars > 180) return 'panels';
  if (has.detail || has.headChars <= 26) return 'poster';
  return 'panels';
}

/**
 * Every part's rectangle for one arrangement, in canvas pixels.
 * `fields` are flat blocks of colour behind the words. A text part carries the ink it is
 * set in (`on`), how it sits in its box (`h`, `v`) and the largest type it may use, as a
 * share of the canvas's short side (`max`).
 */
function place(name, W, H, has) {
  const shape = shapeOf(W, H);
  const S = Math.min(W, H);
  const strip = shape === 'strip', wide = shape === 'wide', tall = shape === 'tall';
  const m = strip ? H * 0.16 : S * 0.075;
  const g = m * 0.6;
  const lh = strip ? H * 0.2 : S * 0.07;            // logo height
  const fh = strip ? H * 0.24 : S * 0.085;          // the row a button or a fact sits in
  const out = { shape: shape, fields: [], text: {} };
  const foot = has.detail || has.cta;

  function box(x, y, w, h) { return { x: x, y: y, w: Math.max(1, w), h: Math.max(1, h) }; }
  function field(role, x, y, w, h, extra) { const f = box(x, y, w, h); f.role = role; if (extra) for (const k in extra) f[k] = extra[k]; out.fields.push(f); return f; }
  function text(id, on, x, y, w, h, align, v, max) {
    if (!has[id]) return;
    const b = box(x, y, w, h);
    b.on = on; b.align = align || 'left'; b.v = v || 'top'; b.max = max;
    out.text[id] = b;
  }
  function pic(x, y, w, h, extra) { if (has.pic) { out.pic = box(x, y, w, h); if (extra) for (const k in extra) out.pic[k] = extra[k]; } }
  // A wide logo gives up height before it leaves the page or runs over its neighbour.
  function logo(on, x, y, side, room) {
    if (!has.logo) return;
    const lw = Math.min(lh * 5, room || (side === 'right' ? x - m : side === 'center' ? W - m * 2 : W - m - x));
    out.logo = { x: side === 'right' ? x - lw : side === 'center' ? x - lw / 2 : x, y: y, w: lw, h: lh, on: on, align: side || 'left', v: 'top' };
  }
  // In a column wide enough, the button and the fact share a row. A narrow one stacks them.
  function shares(w, align) { return has.cta && has.detail && align !== 'center' && w >= S * 0.62; }
  // A column of copy, then a fact, then a button, set from the top or the bottom of a box.
  function stack(on, x, y, w, h, v, align, maxCopy) {
    const row = shares(w, align);
    const rows = row ? 1 : (has.cta ? 1 : 0) + (has.detail ? 1 : 0);
    const tail = rows * fh + (rows && has.copy ? g * 0.7 : 0) + (rows > 1 ? g * 0.35 : 0);
    const ch = has.copy ? h - tail : 0;
    if (has.copy) text('copy', on, x, y, w, ch, align, v, maxCopy || 0.052);
    let ty = v === 'bottom' || has.copy ? y + h - rows * fh - (rows > 1 ? g * 0.35 : 0) : v === 'middle' ? y + (h - rows * fh) / 2 : y;
    if (row) {
      text('cta', on, x, ty, w * 0.52, fh, 'left', 'middle', 0.036);
      text('detail', on, x + w * 0.56, ty, w * 0.44, fh, 'right', 'middle', 0.034);
      return;
    }
    if (has.detail) { text('detail', on, x, ty, w, fh, align, 'middle', 0.036); ty += fh + g * 0.35; }
    if (has.cta) text('cta', on, x, ty, w, fh, align, 'middle', 0.036);
  }

  // The room the copy needs in a column `w` wide: the largest type between `lo` and `hi`
  // (shares of the short side) that stays within `most`, so the copy is given its space
  // before the headline and the picture share out the rest.
  function copyRoom(w, lo, hi, most) {
    if (!has.copy) return 0;
    let need = most;
    for (let k = hi; k >= lo - 1e-6; k -= 0.002) {
      let z = k * S, h = 0;
      if (has.subChars) h += Math.ceil(has.subChars * 0.5 * 1.36 * z / w) * 1.36 * 1.22 * z;
      for (let i = 0; i < has.bodyLines.length; i++) h += Math.ceil(Math.max(1, has.bodyLines[i]) * 0.49 * z / w) * 1.42 * z + (i ? z * 0.5 : 0);
      if (has.subChars && has.bodyLines.length) h += z * 0.75;
      need = h * 1.08;
      if (need <= most) return need;
    }
    return most;
  }
  function tailRoom(w) {
    const rows = shares(w) ? 1 : (has.cta ? 1 : 0) + (has.detail ? 1 : 0);
    return rows * fh + (rows && has.copy ? g * 0.7 : 0) + (rows > 1 ? g * 0.35 : 0);
  }

  if (strip) {
    // A leaderboard or a cover image: the headline, then the action, on one line of sight.
    const pw = has.pic ? Math.min(W * 0.3, H * 1.9) : 0;
    const rw = Math.min(W * 0.32, H * 2.6);
    const side = name === 'blocks' || name === 'panels' || name === 'layered';
    if (name === 'picture' || name === 'centred') pic(0, 0, W, H, { scrim: 'left' });
    else pic(0, 0, pw, H);
    const lx = has.pic && name !== 'picture' && name !== 'centred' ? pw : 0;
    if (side) field('one', lx, 0, W - rw - lx, H);
    const on = side ? 'onOne' : out.pic && out.pic.scrim ? 'onPic' : 'ink';
    text('head', on, lx + m, m, W - rw - lx - m * 2, H - m * 2, 'left', 'middle', 0.5);
    const right = side ? 'ink' : on;
    if (has.logo) logo(right, W - m, m, 'right', rw - m * 2);
    const top = has.logo ? m + lh + g : m;
    if (has.cta) text('cta', right, W - rw + m, H - m - fh, rw - m * 2, fh, 'right', 'middle', 0.17);
    else if (has.detail) text('detail', right, W - rw + m, H - m - fh, rw - m * 2, fh, 'right', 'middle', 0.13);
    if (has.copy && H - m - fh - g - top > H * 0.16) text('copy', right, W - rw + m, top, rw - m * 2, H - m - fh - g * 0.5 - top, 'right', 'middle', 0.12);
    return out;
  }

  if (name === 'panels') {
    if (has.pic) {
      // The original picture form: one full picture, the headline over the message.
      pic(0, 0, W, H, { scrim: 'deep' });
      logo('onPic', W - m, m, 'right');
      const cut = has.copy || foot ? H * 0.52 : H - m;
      text('head', 'onPic', m, m + (has.logo ? lh + g * 0.5 : 0), W - m * 2, cut - m - (has.logo ? lh + g * 0.5 : 0), 'left', 'bottom', 0.24);
      stack('onPic', m, cut + g * 0.6, Math.min(W - m * 2, S * 1.1), H - cut - m - g * 0.6, 'top');
      return out;
    }
    const both = has.copy || foot;
    if (wide) {
      const pwid = both ? W * (has.chars > 260 ? 0.35 : 0.4) : W;
      field('one', 0, 0, pwid, H);
      const bar = has.logo && !both ? lh + g : 0;
      text('head', 'onOne', m, m + bar, pwid - m * 2, H - m * 2 - bar, 'left', 'middle', 0.2);
      logo(both ? 'ink' : 'onOne', W - m, m, 'right');
      stack('ink', pwid + m, m + (has.logo ? lh + g : 0), W - pwid - m * 2, H - m * 2 - (has.logo ? lh + g : 0), 'middle', 'left', 0.06);
    } else {
      const foot2 = has.logo && !foot ? lh + g * 0.8 : 0, sw = has.logo && foot ? Math.min(W - m * 2 - lh * 5 - g * 0.5, S * 0.6) : W - m * 2;
      const ph = both ? Math.max(H * 0.38, Math.min(H * 0.54, H - m * 2 - foot2 - tailRoom(sw) - copyRoom(W - m * 2, 0.026, 0.036, H * 0.42))) : H;
      field('one', 0, 0, W, ph);
      text('head', 'onOne', m, m, W - m * 2, ph - m * 2 - (has.logo && !both ? lh + g : 0), 'left', 'middle', 0.2);
      logo(both ? 'ink' : 'onOne', W - m, H - m - lh, 'right');
      if (sw < W - m * 2 && has.copy) {
        // The copy runs the full width; only the facts below keep clear of the logo.
        const th = tailRoom(sw);
        text('copy', 'ink', m, ph + m, W - m * 2, H - ph - m * 2 - th, 'left', 'top', 0.042);
        const keep = has.copy; has.copy = false;
        stack('ink', m, H - m - th + g * 0.7, sw, th - g * 0.7, 'bottom', 'left');
        has.copy = keep;
      } else stack('ink', m, ph + m, sw, H - ph - m * 2 - foot2, 'top', 'left', 0.048);
    }
    return out;
  }

  if (name === 'poster') {
    // Type as the picture. A rule, then the facts in small columns along the foot.
    let hw = W - m * 2;
    if (has.pic && wide) { pic(W * 0.66, 0, W * 0.34, H); hw = W * 0.66 - m * 1.7; }
    const two = !wide, facts = has.detail || has.cta;
    const cw1 = facts ? hw * (two ? 0.58 : 0.45) - g : has.logo ? hw * 0.7 - g : hw;
    const fy = H - m - (tall ? copyRoom(hw, 0.03, 0.036, H * 0.2) + (foot || has.logo ? S * 0.12 : 0) + S * 0.02
      : Math.max(S * 0.17, copyRoom(cw1, 0.026, 0.034, H * 0.3)));
    const low1 = fy - g * 1.4;                         // where the type and the picture stop
    const cut1 = has.pic && !wide ? H * (tall ? 0.39 : 0.41) : low1;
    if (has.pic && !wide) pic(tall ? 0 : W * 0.4, cut1, tall ? W : W * 0.6, low1 - cut1);
    let hy1 = m * 0.9;
    const fhh = H - m - fy;
    field('rule', m, fy - g * 0.7, hw, Math.max(1, S * 0.004), { line: true });
    if (tall) {
      text('copy', 'ink', m, fy, hw, fhh - (foot || has.logo ? S * 0.13 : 0), 'left', 'top', 0.036);
      text('detail', 'ink', m, H - m - S * 0.1, hw * 0.5 - g, S * 0.1, 'left', 'bottom', 0.034);
      if (has.cta) text('cta', 'ink', m + hw * 0.5, H - m - fh, hw * 0.5, fh, 'right', 'bottom', 0.034);
      if (!has.cta) logo('ink', W - m, H - m - lh, 'right');
      else if (!has.detail) logo('ink', m, H - m - lh, 'left');
      else if (has.logo) { logo('ink', m, m, 'left'); hy1 = m + lh + g * 0.6; }
    } else if (two) {
      // Square: the copy on the left, the facts in a column of their own on the right.
      const fx = m + hw * 0.58, fw1 = hw * 0.42;
      text('copy', 'ink', m, fy, cw1, fhh, 'left', 'top', 0.034);
      text('detail', 'ink', facts ? fx : m, fy, fw1, fhh - (has.cta ? fh + g * 0.4 : 0), 'left', 'top', 0.034);
      if (has.cta) text('cta', 'ink', fx, H - m - fh, fw1, fh, 'left', 'bottom', 0.034);
      if (has.pic) logo('ink', m, low1 - lh, 'left', W * 0.4 - m - g);
      else if (facts) { logo('ink', m, m, 'left'); if (has.logo) hy1 = m + lh + g * 0.6; }
      else logo('ink', m + hw, H - m - lh, 'right', hw * 0.3);
    } else {
      text('copy', 'ink', m, fy, cw1, fhh, 'left', 'top', 0.036);
      text('detail', 'ink', m + hw * 0.45, fy, hw * 0.27, fhh, 'left', 'top', 0.036);
      if (has.cta) text('cta', 'ink', m + hw * 0.72, has.logo ? fy : H - m - fh, hw * 0.28, fh, 'right', 'top', 0.034);
      logo('ink', m + hw, H - m - lh, 'right', hw * 0.27);
    }
    text('head', 'ink', m, hy1, hw, (has.pic && !wide ? cut1 - g : low1) - hy1, 'left', 'top', 0.42);
    return out;
  }

  if (name === 'picture') {
    // The picture is the page. Without one, a large disc of brand colour takes its place.
    if (has.pic) pic(0, 0, W, H, { scrim: 'foot' });
    const oi = has.pic ? 'onPic' : 'ink';
    logo(oi, m, m, 'left');
    const under = has.logo ? m + lh + g * 0.8 : m;
    const act = foot ? fh + g * 0.7 : 0;
    const hw2 = tall ? W - m * 2 : wide ? W * 0.62 : W * 0.8;
    const low = copyRoom(Math.min(hw2, S * 1.05), 0.028, 0.038, H * 0.26);
    let hh = tall ? H * 0.36 : H * 0.42;
    const air = low ? g * 0.75 : 0, foot1 = H - m - act - low - air, hy = Math.max(under, foot1 - hh);
    hh = foot1 - hy;
    if (!has.pic) {
      // It rises off the top corner and stops above the words, whatever their length.
      const stop = wide ? H - m - fh - g * 1.4 : hy - g * 0.2;
      const dd = wide ? Math.min(stop + S * 0.14, W * 0.44) : Math.min(S * 0.98, stop / 0.68);
      const dx = wide ? Math.max(m + hw2 + g, W * 0.99 - dd) : W - dd * 0.66;
      if (!wide) field('tone', W - dd * 1.12, hy - dd * 0.12, dd * 1.2, dd * 1.2, { disc: true });
      field('bold', dx, stop - dd, dd, dd, { disc: true });
    }
    text('head', oi, m, hy, hw2, hh, 'left', 'bottom', tall ? 0.17 : 0.18);
    text('copy', oi, m, hy + hh + air, Math.min(hw2, S * 1.05), low, 'left', 'top', 0.04);
    text('cta', oi, m, H - m - fh, W * 0.5 - m, fh, 'left', 'middle', 0.036);
    text('detail', oi, has.cta ? W * 0.5 : m, H - m - fh, W * 0.5 - m, fh, has.cta ? 'right' : 'left', 'middle', 0.036);
    return out;
  }

  if (name === 'editorial') {
    // A magazine page: a running head, a quiet headline, the copy set in from the margin.
    const ty = m + lh + g * 0.7;
    logo('ink', m, m, 'left');
    text('detail', 'ink', W * 0.45, m, W * 0.55 - m, lh, 'right', 'middle', 0.03);
    field('rule', m, ty, W - m * 2, Math.max(1, S * 0.002), { line: true });
    const by = ty + g;
    if (wide) {
      const px = has.pic ? W * 0.58 : W;
      pic(px, ty + Math.max(1, S * 0.002), W - px, H - ty);
      text('head', 'ink', m, by, (has.pic ? px - g * 1.6 : W * 0.9) - m, H * 0.44, 'left', 'top', has.pic ? 0.135 : 0.2);
      const cx = has.pic ? W * 0.2 : W * 0.5;
      const cw = has.pic ? px - g * 1.6 - cx : W * 0.5 - m;
      const cy = by + H * 0.44 + g * 0.6;
      if (has.copy) text('copy', 'ink', cx, cy, cw, H - m - cy - (has.cta ? fh + g * 0.5 : 0), 'left', 'bottom', 0.034);
      if (has.cta) text('cta', 'ink', cx, H - m - fh, cw, fh, 'left', 'middle', 0.032);
    } else {
      const hh3 = H * (has.pic ? (tall ? 0.19 : 0.22) : 0.4);
      text('head', 'ink', m, by, W - m * 2, hh3, 'left', 'top', has.pic ? 0.125 : 0.21);
      const iy = by + hh3 + g * 0.6;
      if (has.pic && !tall) {
        // Square: the copy stands beside the picture, which runs off the corner of the page.
        pic(W * 0.46, iy, W * 0.54, H - iy);
        stack('ink', m, iy, W * 0.46 - m - g, H - m - iy, 'bottom', 'left', 0.032);
        delete out.text.detail;
        text('detail', 'ink', W * 0.45, m, W * 0.55 - m, lh, 'right', 'middle', 0.03);
        return out;
      }
      const cneed = copyRoom(W * 0.76 - m, 0.027, 0.034, H * 0.34) + (has.cta ? fh + g * 0.5 : 0);
      const ih = has.pic ? Math.max(H * 0.16, Math.min(H * 0.4, H - m - iy - g * 0.8 - cneed)) : 0;
      pic(W * 0.24, iy, W * 0.76, ih);
      const cy2 = iy + (ih ? ih + g * 0.8 : 0);
      if (has.copy) text('copy', 'ink', W * 0.24, cy2, W * 0.76 - m, H - m - cy2 - (has.cta ? fh + g * 0.5 : 0), 'left', has.pic ? 'top' : 'bottom', 0.034);
      if (has.cta) text('cta', 'ink', W * 0.24, H - m - fh, W * 0.76 - m, fh, 'left', 'middle', 0.032);
    }
    return out;
  }

  if (name === 'blocks') {
    // Flat colour on a strict grid. A part that is missing gives its cell to a neighbour.
    const c = wide ? 4 : 2, r = tall ? 4 : 2;
    const cwid = W / c, chei = H / r, p = m * 0.62;
    const cell = function (role, on, id, cx0, cy0, cs, rs, v, max) {
      if (role) field(role, cx0 * cwid, cy0 * chei, cs * cwid, rs * chei);
      if (id) text(id, on, cx0 * cwid + p, cy0 * chei + p, cs * cwid - p * 2, rs * chei - p * 2, 'left', v || 'bottom', max);
    };
    const mark = function (role, on, cx0, cy0, cs, rs) {
      field(role, cx0 * cwid, cy0 * chei, cs * cwid, rs * chei);
      if (has.logo) out.logo = { x: cx0 * cwid + p, y: cy0 * chei + p, w: cs * cwid - p * 2, h: Math.min(lh * 1.25, rs * chei - p * 2), on: on, align: 'left', v: 'top' };
      const hasFact = has.detail || has.cta;
      if (hasFact) {
        const both2 = has.detail && has.cta ? 2 : 1, used = has.logo ? out.logo.h + g * 0.4 : 0;
        const bh = Math.min(fh, (rs * chei - p * 2 - used - g * 0.25) / both2);
        if (has.cta) text('cta', on, cx0 * cwid + p, (cy0 + rs) * chei - p - bh, cs * cwid - p * 2, bh, 'left', 'bottom', 0.034);
        if (has.detail) text('detail', on, cx0 * cwid + p, (cy0 + rs) * chei - p - bh - (has.cta ? bh + g * 0.25 : 0), cs * cwid - p * 2, bh, 'left', 'bottom', 0.032);
      }
    };
    if (wide) {
      if (has.pic) {
        pic(2 * cwid, 0, 2 * cwid, H);
        cell('one', 'onOne', 'head', 0, 0, 2, has.copy ? 1 : 1, 'bottom', 0.15);
        if (has.copy) { cell('three', 'onThree', 'copy', 0, 1, 1, 1, 'bottom', 0.034); mark('two', 'onTwo', 1, 1, 1, 1); }
        else mark('two', 'onTwo', 0, 1, 2, 1);
      } else {
        cell('one', 'onOne', 'head', 0, 0, 3, has.copy ? 1.2 : 2, 'bottom', 0.22);
        if (has.copy) { cell('three', 'onThree', 'copy', 0, 1.2, 2, 0.8, 'top', 0.04); field('two', 2 * cwid, 1.2 * chei, cwid, 0.8 * chei); }
        field('three', 3 * cwid, 0, cwid, 1.2 * chei);
        if (!has.copy) { out.fields.pop(); field('three', 3 * cwid, 0, cwid, chei); }
        mark(has.copy ? 'ground' : 'two', has.copy ? 'ink' : 'onTwo', 3, has.copy ? 1.2 : 1, 1, has.copy ? 0.8 : 1);
      }
    } else if (tall) {
      if (has.pic) {
        pic(0, 0, W, 1.7 * chei);
        cell('one', 'onOne', 'head', 0, 1.7, 2, 1.2, 'bottom', 0.15);
      } else {
        cell('one', 'onOne', 'head', 0, 0, 2, 2.2, 'bottom', 0.2);
        field('two', 0, 2.2 * chei, cwid, 0.7 * chei); field('three', cwid, 2.2 * chei, cwid, 0.7 * chei);
      }
      if (has.copy) { cell('three', 'onThree', 'copy', 0, 2.9, 1, 1.1, 'top', 0.036); mark('two', 'onTwo', 1, 2.9, 1, 1.1); }
      else mark('two', 'onTwo', 0, 2.9, 2, 1.1);
      if (!has.pic) out.fields[2].role = 'ground';
    } else {
      cell('one', 'onOne', 'head', 0, 0, has.pic ? 1 : 2, 1.1, 'bottom', 0.17);
      pic(cwid, 0, cwid, 1.1 * chei);
      if (has.copy) { cell('three', 'onThree', 'copy', 0, 1.1, 1, 0.9, 'top', 0.038); mark('two', 'onTwo', 1, 1.1, 1, 0.9); }
      else mark('two', 'onTwo', 0, 1.1, 2, 0.9);
    }
    return out;
  }

  if (name === 'framed') {
    // A print on a wall: a wide mount, the picture, and a caption that keeps its distance.
    if (wide) {
      const fw = W * 0.6 - m;
      if (has.pic) pic(m, m, fw, H - m * 2);
      else { field('one', m, m, fw, H - m * 2); text('head', 'onOne', m * 2, m * 2, fw - m * 2, H - m * 4, 'left', 'bottom', 0.17); }
      const rx = m + fw + m * 0.9, rwid = W - rx - m;
      logo('ink', rx, m, 'left');
      const ry = m + (has.logo ? lh + g : 0), rh = H - m - ry;
      if (has.pic) {
        const sh = has.copy || foot ? Math.min(rh * 0.68, copyRoom(rwid, 0.026, 0.032, rh * 0.5) + tailRoom(rwid)) : 0;
        text('head', 'ink', rx, ry, rwid, rh - sh - (sh ? g * 0.6 : 0), 'left', 'bottom', 0.1);
        if (sh) stack('ink', rx, H - m - sh, rwid, sh, 'top', 'left', 0.032);
      } else stack('ink', rx, ry, rwid, rh, 'bottom', 'left', 0.036);
    } else {
      if (has.pic && !tall && (has.logo || foot) && (has.copy || has.head)) {
        // Square: the words on the left of the caption, the facts and the logo on the right.
        const lw = (W - m * 2) * 0.62 - g, rx2 = m + (W - m * 2) * 0.62, rw2 = (W - m * 2) * 0.38;
        const hn = has.head ? S * 0.17 : 0, cn = copyRoom(lw, 0.026, 0.03, H * 0.25);
        const ch2 = Math.max(hn + cn + (cn ? g * 0.4 : 0), tailRoom(0) + (has.logo ? lh + g * 0.5 : 0)), cy3 = H - m - ch2;
        pic(m, m, W - m * 2, cy3 - m - g);
        text('head', 'ink', m, cy3, lw, has.copy ? hn : ch2, 'left', 'top', 0.085);
        text('copy', 'ink', m, cy3 + hn + g * 0.4, lw, ch2 - hn - g * 0.4, 'left', 'top', 0.03);
        logo('ink', rx2, cy3, 'left');
        if (has.cta) text('cta', 'ink', rx2, H - m - fh, rw2, fh, 'left', 'bottom', 0.033);
        if (has.detail) text('detail', 'ink', rx2, H - m - fh * (has.cta ? 2 : 1) - (has.cta ? g * 0.35 : 0), rw2, fh, 'left', 'bottom', 0.032);
        return out;
      }
      const capw = (W - m * 2) * (has.logo ? 0.62 : 1);
      const capn = has.pic ? S * 0.2 + copyRoom(capw, 0.026, 0.03, H * 0.24) + tailRoom(capw) + g * 0.4 : copyRoom(capw, 0.028, 0.036, H * 0.3) + tailRoom(capw);
      const ph2 = Math.max(H * 0.34, Math.min(H * 0.66, H - m * 2 - g - Math.max(capn, lh)));
      if (has.pic) pic(m, m, W - m * 2, ph2);
      else { field('one', m, m, W - m * 2, ph2); text('head', 'onOne', m * 2, m * 2, W - m * 4, ph2 - m * 2, 'left', 'bottom', 0.16); }
      const yy = m + ph2 + g, left = H - m - yy;
      if (has.pic) {
        const hh4 = has.copy || foot ? S * 0.2 : left - (has.logo ? lh + g * 0.5 : 0);
        text('head', 'ink', m, yy, W - m * 2, hh4, 'left', 'top', 0.09);
        stack('ink', m, yy + hh4 + g * 0.4, capw, left - hh4 - g * 0.4, 'top', 'left', 0.032);
      } else stack('ink', m, yy, capw, left, 'top', 'left', 0.036);
      logo('ink', W - m, H - m - lh, 'right', (W - m * 2) * 0.36);
    }
    return out;
  }

  if (name === 'layered') {
    // A card laid over the picture's edge, so the two read as one object.
    if (wide) {
      if (has.pic) pic(W * 0.34, 0, W * 0.66, H); else field('three', W * 0.34, 0, W * 0.66, H);
      logo('ink', m, m, 'left');
      const ky = has.logo ? m + lh + g * 1.1 : m * 1.6, kw = W * 0.52, kh = H - m - ky;
      field('one', m, ky, kw, kh, { over: true });
      const low2 = copyRoom(kw - m * 1.7, 0.027, 0.032, kh * 0.36) + tailRoom(kw - m * 1.7);
      const split2 = low2 ? kh - low2 - m * 0.85 : kh;
      text('head', 'onOne', m * 1.85, ky + m * 0.85, kw - m * 1.7, split2 - m * 1.1, 'left', 'top', 0.145);
      stack('onOne', m * 1.85, ky + split2, kw - m * 1.7, kh - split2 - m * 0.85, 'bottom', 'left', 0.036);
    } else {
      const ph3 = H * (has.pic ? 0.64 : 0.5);
      if (has.pic) pic(0, 0, W, ph3, has.logo ? { scrim: 'top' } : null); else field('three', 0, 0, W, ph3);
      logo(has.pic ? 'onPic' : 'onThree', m, m, 'left');
      const low3 = copyRoom(W - m * 3.7, 0.027, 0.034, H * 0.24) + tailRoom(W - m * 3.7);
      const kh2 = Math.min(H * (has.pic ? 0.66 : 0.74), low3 + m * 1.7 + (tall ? H * (has.pic ? 0.17 : 0.34) : H * 0.22)), ky2 = H - m - kh2;
      field('one', m, ky2, W - m * 2, kh2, { over: true });
      const split3 = low3 ? kh2 - low3 - m * 0.85 : kh2;
      text('head', 'onOne', m * 1.85, ky2 + m * 0.85, W - m * 3.7, split3 - m, 'left', 'top', 0.12);
      stack('onOne', m * 1.85, ky2 + split3, W - m * 3.7, kh2 - split3 - m * 0.85, 'bottom', 'left', 0.036);
    }
    return out;
  }

  // centred: a title card.
  if (has.pic) pic(0, 0, W, H, { scrim: 'deep' });
  const ci = has.pic ? 'onPic' : 'ink';
  logo(ci, W / 2, m, 'center');
  text('detail', ci, m, H - m - fh, W - m * 2, fh, 'center', 'middle', 0.034);
  let ctop = m + (has.logo ? lh + g : 0), cbot = H - m - (has.detail ? fh + g : 0);
  let chh = cbot - ctop;
  if (has.copy && !has.cta) cbot = ctop + chh * 0.84;
  chh = cbot - ctop;
  const tail2 = (has.copy ? chh * 0.24 : 0) + (has.cta ? fh + g * 0.8 : 0);
  const inset = tall ? m : W * 0.12;
  text('head', ci, inset, ctop, W - inset * 2, chh - tail2 - (tail2 ? g * 0.9 : 0), 'center', tail2 ? 'bottom' : 'middle', 0.2);
  const ny = cbot - tail2;
  if (has.copy) text('copy', ci, inset * 1.3, ny, W - inset * 2.6, chh * 0.24, 'center', 'top', 0.042);
  if (has.cta) text('cta', ci, inset, cbot - fh, W - inset * 2, fh, 'center', 'middle', 0.036);
  return out;
}

// ── the picture of a person, and a chosen logo corner ───────────────────────

// A portrait sits in a circle at the start of the headline's box and the words move along.
function seatPortrait(out) {
  const h = out.text.head || out.text.copy;
  if (!h) return null;
  const across = h.w > h.h * 1.5;
  const d = across ? Math.min(h.h * 0.8, h.w * 0.3) : Math.min(h.w * 0.5, h.h * 0.42);
  const shot = { x: h.align === 'center' && !across ? h.x + (h.w - d) / 2 : h.x, y: across ? h.y + (h.h - d) * (h.v === 'top' ? 0 : h.v === 'bottom' ? 1 : 0.5) : h.y, w: d, h: d };
  const gap = d * 0.16;
  if (across) { h.x += d + gap; h.w -= d + gap; h.align = 'left'; } else { h.y += d + gap; h.h -= d + gap; }
  return shot;
}

function overlap(a, b) { return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; }

// A corner someone chose wins over the arrangement's own place, and the words step aside.
function moveLogo(out, corner, W, H) {
  if (!out.logo || !CORNERS[corner]) return;
  const S = Math.min(W, H), m = out.shape === 'strip' ? H * 0.16 : S * 0.075;
  const l = out.logo, right = corner.indexOf('right') > 0, low = corner.indexOf('bottom') === 0;
  l.h = Math.min(l.h, out.shape === 'strip' ? H * 0.2 : S * 0.07); l.w = l.h * 5;
  l.x = right ? W - m - l.w : m; l.y = low ? H - m - l.h : m; l.align = right ? 'right' : 'left';
  l.on = groundUnder(out, l);
  Object.keys(out.text).forEach(function (id) {
    const t = out.text[id];
    if (!overlap(t, l)) return;
    const clear = l.h + m * 0.4;
    if (low) t.h = Math.max(1, Math.min(t.h, l.y - m * 0.4 - t.y));
    else { const ny = l.y + clear; t.h = Math.max(1, t.h - (ny - t.y)); t.y = ny; }
  });
}

// Which ink reads where the middle of a box lands: the last block painted there decides.
function groundUnder(out, b) {
  let x = b.align === 'right' ? b.x + b.w * 0.7 : b.x + b.w * 0.3, y = b.y + b.h / 2, on = 'ink';
  function hit(r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  if (out.pic && hit(out.pic)) on = 'onPic';
  out.fields.forEach(function (f) {
    if (!f.line && f.role !== 'ground' && hit(f)) on = 'on' + f.role[0].toUpperCase() + f.role.slice(1);
  });
  return on;
}

// ── render ──────────────────────────────────────────────────────────────────

let _theme = null;

// The size sliders are relative, and saved documents hold the numbers they started with.
// Those starting numbers count as full size.
const FULL = { head: ['headingFontSize', 1.15], copy: ['bodyFontSize', 0.9], cta: ['ctaFontSize', 0.65] };
function scaleOf(id, v) {
  const f = FULL[id], n = f ? Number(v[f[0]]) : 0;
  return n > 0 ? Math.round(n / f[1] * 1000) / 1000 : 1;
}

function str(v) { return typeof v === 'string' ? v : v == null ? '' : String(v); }
function pct(v, of) { return (Math.round(v / of * 1e5) / 1e3) + '%'; }
function rect(b, W, H) { return 'left:' + pct(b.x, W) + ';top:' + pct(b.y, H) + ';width:' + pct(b.w, W) + ';height:' + pct(b.h, H); }

async function render(ctx) {
  const v = {};
  ctx.model.forEach(function (i) { v[i.id] = i.value; });
  const size = ctx.canvasSize && ctx.canvasSize.width > 0 && ctx.canvasSize.height > 0 ? ctx.canvasSize : { width: 1920, height: 1080 };
  const W = size.width, H = size.height;
  if (!_theme) _theme = await readTheme();
  const pal = palette(str(v.theme), _theme);
  const pic = v.bgImage && v.bgImage.url ? v.bgImage : null;
  const plain = (str(v.subheading) + ' ' + str(v.body)).trim();
  const has = {
    pic: !!pic, head: !!str(v.heading).trim(), copy: !!plain, detail: !!str(v.detail).trim(), cta: !!str(v.cta).trim(),
    logo: !!v.logo && v.logo !== 'none', chars: plain.length, headChars: str(v.heading).trim().length,
    subChars: str(v.subheading).trim().length,
    bodyLines: str(v.body).split('\n').filter(function (l) { return l.trim(); }).map(function (l) { return l.trim().length; }),
  };
  let name = ARRANGEMENTS[v.arrangement] ? v.arrangement : 'panels';
  if (name === 'auto') name = chooseArrangement(has, shapeOf(W, H));
  function arrange(which) {
    const o = place(which, W, H, has);
    if (v.headshot && v.headshot.url) o.shot = seatPortrait(o);
    if (v.logo !== 'auto') moveLogo(o, v.logo, W, H);
    return o;
  }
  const out = arrange(name);

  // Over a picture the words sit on a scrim of the ink that suits the theme, so the pair is known.
  let scrim = luminance(pal.ground) < 0.4 ? pal.ground : pal.ground === _theme.lead ? _theme.lead : pal.ground;
  if (name === 'picture' || (out.pic && out.pic.scrim === 'top')) scrim = readable([_theme.text, '#101418'], '#ffffff', 7);
  const inks = {
    ink: pal.ink, onOne: pal.onOne, onTwo: pal.onTwo, onThree: pal.onThree,
    onPic: readable([_theme.surface, _theme.text, '#ffffff', '#111111'], scrim, 4.5),
  };
  const own = hex(v.fgColor);
  function inkFor(role) { return own && role !== 'onTwo' ? own : inks[role] || pal.ink; }
  function groundOf(role) { return role === 'onPic' ? scrim : role === 'onOne' ? pal.one : role === 'onTwo' ? pal.two : role === 'onThree' ? pal.three : pal.ground; }

  const S = Math.min(W, H);
  const parts = {};
  Object.keys(out.text).forEach(function (id) {
    const b = out.text[id];
    parts[id] = {
      style: rect(b, W, H) + ';color:' + inkFor(b.on) + ';--on:' + groundOf(b.on),
      cls: 'dl-' + b.align + ' dl-v' + b.v, scale: scaleOf(id, v), max: Math.round(b.max * 1000) / 10,
    };
  });
  function fillOf(f) { return f.role === 'rule' ? mix(pal.ground, pal.ink, 0.55) : f.role === 'ground' ? pal.ground : pal[f.role]; }
  out.fields.sort(function (a, b) { return (a.over ? 1 : 0) - (b.over ? 1 : 0); });
  const fields = out.fields.map(function (f) {
    const fill = fillOf(f);
    const from = f.w >= W * 0.98 ? 'up' : f.x + f.w / 2 < W / 2 ? 'left' : 'right';
    return { over: !!f.over, style: rect(f, W, H) + ';background:' + fill, cls: (f.disc ? 'dl-disc ' : '') + (f.over ? 'dl-over ' : '') + (f.line ? 'dl-line' : 'dl-block'), from: f.line ? 'left' : from };
  });

  let logo = null, warning = '';
  if (out.logo) {
    // The logo takes the side the words take, so the two always match.
    const dark = luminance(inks[out.logo.on] || pal.ink) > 0.4;
    logo = await resolveBrandLogo(dark, v.logoStyle !== 'brand');
    warning = brandLogoWarning(!logo);
  }

  const motion = MOTIONS[v.motion] ? v.motion : 'none';
  // One arrangement as plain numbers, for the template to move between.
  function stageOf(o) {
    function at(b) { return b ? { l: +(b.x / W * 100).toFixed(3), t: +(b.y / H * 100).toFixed(3), w: +(b.w / W * 100).toFixed(3), h: +(b.h / H * 100).toFixed(3) } : null; }
    const st = { fields: [], text: {}, pic: at(o.pic), shot: at(o.shot), logo: at(o.logo), veil: !!(o.pic && o.pic.scrim) };
    o.fields.forEach(function (f) { const b = at(f); b.fill = fillOf(f); b.r = f.disc ? '50%' : '0%'; b.z = f.over ? 2 : 0; st.fields.push(b); });
    Object.keys(o.text).forEach(function (id) {
      const b = o.text[id], q = at(b);
      q.a = b.align; q.v = b.v; q.max = Math.round(b.max * 1000) / 10; q.ink = inkFor(b.on); st.text[id] = q;
    });
    // One logo file serves the whole piece, so it shows only where its shade reads.
    if (o.logo && out.logo) st.logoShows = luminance(inks[o.logo.on] || pal.ink) > 0.4 === luminance(inks[out.logo.on] || pal.ink) > 0.4;
    return st;
  }
  const stages = motion === 'rearrange' ? VIA[name].map(function (n) { return stageOf(arrange(n)); }).concat([stageOf(out)]) : undefined;
  const unit = _theme.short || 320, block = _theme.long || 640;
  const notices = {};
  if (warning) notices.logo = { tone: 'warning', text: warning };
  if (own && out.text.head && contrast(own, groundOf(out.text.head.on)) < 3) {
    notices.fgColor = { tone: 'warning', text: 'This colour is hard to read on the background. Clear it to use the design system\u2019s own.' };
  }
  return {
    inputNotices: notices,
    dlName: name, dlShape: out.shape,
    dlStyle: 'background:' + pal.ground + ';color:' + pal.ink + ';--accent:' + pal.accent + ';--scrim:' + scrim + ';--short:' + Math.round(S),
    dlUnder: fields.filter(function (f) { return !f.over; }), dlOver: fields.filter(function (f) { return f.over; }),
    dlPic: out.pic ? { style: rect(out.pic, W, H), scrim: out.pic.scrim || '' } : null,
    dlShot: out.shot ? { style: rect(out.shot, W, H) } : null,
    dlHead: parts.head || null, dlCopy: parts.copy || null, dlDetail: parts.detail || null, dlCta: parts.cta || null,
    dlLogo: logo && out.logo ? { style: rect(out.logo, W, H), cls: 'dl-' + out.logo.align, url: logo.url } : null,
    dlHasMotion: motion !== 'none',
    dlMotionJson: JSON.stringify({ motion: motion, unitMs: unit, blockMs: block, holdMs: 1600, gapMs: Math.round(unit * 0.28), ease: _theme.ease || 'cubic-bezier(0.2,0,0,1)', stages: stages }).replace(/</g, '\\u003c'),
  };
}

async function onInit(ctx) { _theme = null; return render(ctx); }
async function onInput(ctx) {
  // A theme, colourway or design system change arrives as '__tokens': read the colours again.
  if (ctx.id === '__tokens') _theme = null;
  return render(ctx);
}
