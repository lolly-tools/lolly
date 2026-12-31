// SPDX-License-Identifier: MPL-2.0
// Quote: the words, the colours the design system offers for them, and the motion.
//
// 1. The two layouts the tool shipped with (beside, centred) keep their markup and
//    their colours when none of the new fields is filled, so an old link renders as
//    it did. Everything below that reaches them is opt-in by a field being set.
//
// 2. MARKUP built here reaches the template through {{{ }}}, so every value the person
//    typed goes through esc() first. Style values are parsed to a hex colour or a
//    number before they are written.
//
// 3. COLOUR. Each ground has a colour for the words made to sit on that ground. A
//    decoration or a highlight is measured against its own ground, under the active
//    colourway, light or dark. The primary colour is never used for words on the
//    surface.
//
// 4. MOTION is data here and playback in the template's script: the hook chooses the
//    units and reads durations and curves from the design system. The script assigns
//    them once the page is laid out, because a line only exists after layout.
//
// 5. A PICTURE BEHIND the words is a scene around the card: the card keeps every layout
//    and is given a part of the frame. A colour laid over a picture is measured against
//    the lightest and the darkest pixel the picture could hold, so the words read on
//    any picture without looking at it.
//
// Nothing here touches the page, so the hooks can run in a Worker.

// === lolly:shared esc - generated from community/_shared/text.js; edit there and run npm run sync:shared ===
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
// === /lolly:shared esc ===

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

const GROUNDS = { lead: 1, ink: 1, paper: 1 };
const STYLES = { classic: 1, sanctuary: 1, swiss: 1, editorial: 1, contrast: 1, tinted: 1 };
const MOTIONS = { none: 1, word: 1, line: 1, sweep: 1, draw: 1 };
// How far a layout may grow its type to fill the frame. The two original layouts
// never grow; they only shrink when a long quote would not fit.
const GROW = { type: 4.5, glyph: 3, pull: 3, citation: 2.4, portrait: 2.4, marker: 2.2 };
const PLAY_LABEL = 'Play motion';
const BEHIND = { block: 1, fade: 1, wash: 1 };
// What stands in for a ground the design system did not give: the stylesheet's fallbacks.
const BASE_GROUND = { lead: '#1e293b', ink: '#0f172a', paper: '#ffffff' };

// Built-in timing where a design system names none. A system's motion tokens replace them.
const UNIT_MS = 400;
const BLOCK_MS = 700;
const STAGGER_MS = 80;
const EASE = 'cubic-bezier(0.05,0.7,0.1,1)';

// An entrance longer than this stops being an entrance, so a long quote deals faster.
const MAX_DEAL_MS = 5000;

const RTL_RE = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LTR_RE = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/;
const CJK_RE = /[぀-ヿ㐀-䶿一-鿿豈-﫿ｦ-ﾟ]/;
// Kept with the character before: a line never starts with one of these.
const CJK_CLOSE_RE = /^[、。，．！？：；）」』】〉》”’…ー々]$/;
// Kept with the character after: a line never ends with one of these.
const CJK_OPEN_RE = /^[（「『【〈《“‘]$/;

function clean(v) {
  return v == null ? '' : String(v).trim();
}

function inputs(model) {
  const o = {};
  (model || []).forEach((i) => { o[i.id] = i.value; });
  return o;
}

function own(table, key) {
  return Object.hasOwn(table, key);
}

// ── text units ──────────────────────────────────────────────────────────────

const SEGMENTER = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

function graphemes(s) {
  if (!SEGMENTER) return Array.from(s);
  return Array.from(SEGMENTER.segment(s), (r) => r.segment);
}

// One run with no spaces in it, as the units that move together. Latin, Arabic and
// Hangul take the whole word. Chinese and Japanese have no spaces, so each character
// is its own unit, with its punctuation held to it so the line breaker cannot strand
// the mark at the start or end of a line.
function runUnits(run) {
  if (!CJK_RE.test(run)) return [run];
  const out = [];
  let open = '';
  graphemes(run).forEach((g) => {
    if (CJK_OPEN_RE.test(g)) { open += g; return; }
    if (CJK_CLOSE_RE.test(g) && out.length && !open) { out[out.length - 1] += g; return; }
    out.push(open + g);
    open = '';
  });
  if (open) out.push(open);
  return out;
}

// A reading order the browser can only keep while the runs stay inline: an atomic
// inline counts as a neutral character, so splitting an embedded Latin phrase out of
// an Arabic sentence would reverse its words. Correct order beats moving by word.
function mixedDirection(text) {
  return RTL_RE.test(text) && LTR_RE.test(text);
}

// The whitespace-separated pieces of a stretch of text, keeping whether a space
// followed each one, so `dis[appear]s` stays one word on the page.
function pieces(text) {
  const list = [];
  for (const m of text.matchAll(/(\S+)(\s*)/g)) list.push({ text: m[1], space: m[2] });
  return { leading: /^\s/.test(text), list };
}

// The stretch of the quote the person asked to emphasise, or null. Exact first, then
// ignoring case. Never a guess: a phrase that is not in the quote marks nothing.
function findPhrase(quote, phrase) {
  if (!phrase) return null;
  let at = quote.indexOf(phrase);
  let end = at + phrase.length;
  if (at < 0) {
    let re;
    try { re = new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu'); } catch { return null; }
    const m = re.exec(quote);
    if (!m) return null;
    at = m.index;
    end = at + m[0].length;
  }
  // A marker stops at a space: cutting a word would let the line break inside it and
  // break the shaping of a joining script, and a mark left beside the marker would sit
  // half under its edge. Han and Kana have no spaces and run to their own characters.
  if (!CJK_RE.test(quote.slice(at, end))) {
    while (at > 0 && !/\s/.test(quote[at - 1])) at--;
    while (end < quote.length && !/\s/.test(quote[end])) end++;
  } else {
    // Its closing mark stays with it, so no line starts on that mark.
    while (end < quote.length && CJK_CLOSE_RE.test(quote[end])) end++;
  }
  return { start: at, end: end };
}

// The quote's markup, or '' when plain text does the job (no motion by word, no
// phrase), which is what leaves the original layouts' markup unchanged.
function quoteMarkup(quote, phrase, opts) {
  const hit = findPhrase(quote, phrase);
  if (!opts.split && !hit) return { html: '', units: 0 };
  const stretches = hit
    ? [{ text: quote.slice(0, hit.start) }, { text: quote.slice(hit.start, hit.end), em: true }, { text: quote.slice(hit.end) }]
    : [{ text: quote }];
  let units = 0;
  let html = '';
  stretches.forEach((st) => {
    if (!st.text) return;
    // With no motion by word, plain text stays plain and only a marker needs its own box.
    if (!opts.split && !(st.em && opts.marker)) {
      html += st.em ? '<span class="qc-em">' + esc(st.text) + '</span>' : esc(st.text);
      return;
    }
    const p = pieces(st.text);
    if (p.leading) html += esc(st.text.match(/^\s+/)[0]);
    p.list.forEach((piece) => {
      runUnits(piece.text).forEach((u) => {
        units++;
        const cls = 'qc-w' + (st.em ? (opts.marker ? ' qc-hl' : ' qc-em') : '');
        html += '<span class="' + cls + '" aria-hidden="true">'
          + (st.em && opts.marker ? '<span class="qc-hlbg" aria-hidden="true"></span>' : '')
          + esc(u) + '</span>';
      });
      if (piece.space) html += esc(piece.space);
    });
  });
  return {
    html: '<span class="qc-split" role="text" aria-label="' + esc(quote) + '">' + html + '</span>',
    units: units,
  };
}

// ── the source line ─────────────────────────────────────────────────────────

// Join what was typed and nothing else: an empty field leaves no separator behind,
// and a value that already ends in punctuation does not get a second mark.
function joinParts(parts, sep) {
  return parts.filter(Boolean).join(sep);
}

// A list in Arabic script takes its own comma.
function commaFor(text) {
  return ARABIC_RE.test(text) ? '\u060C ' : ', ';
}

function period(html) {
  return html && !/[.!?…。！？؟۔]$/.test(html.replace(/<[^>]+>/g, '')) ? html + '.' : html;
}

function shortLink(url) {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
}

// A link wraps the way a person would break it by hand: between its path parts and query
// parameters first, each part staying whole while it fits on a line, then at the punctuation
// inside a part. A word is cut only when that word alone is wider than the frame.
function linkMarkup(url) {
  const parts = shortLink(url).match(/[^/?&#]*\/+|[?&#][^/?&#]*|[^/?&#]+/g) || [];
  return parts
    .map((part) => '<span class="qc-link-part">' + part.split(/(?=[._~%=-])/).map(esc).join('<wbr>') + '</span>')
    .join('<wbr>');
}

function sourceLines(v) {
  const name = clean(v.name);
  const role = clean(v.role);
  const work = clean(v.source);
  const pub = clean(v.publication);
  const date = clean(v.date);
  const link = clean(v.url);
  // Arabic and Hebrew have no italic of their own, and a face slanted by machine reads as a mistake.
  const cite = work ? (RTL_RE.test(work) ? '<cite class="qc-cite-upright">' : '<cite>') + esc(work) + '</cite>' : '';
  const comma = commaFor(name + role + work + pub);
  const where = joinParts([esc(pub), esc(date)], comma);
  return {
    // Beside any other layout: the work and where it appeared, one line.
    sourceHtml: joinParts([cite, where], comma),
    // A citation runs them together as one reference, the way a paper does.
    refHtml: joinParts([period(joinParts([esc(name), esc(role)], comma)), period(cite), period(where)], ' '),
    linkHtml: link ? linkMarkup(link) : '',
  };
}

// ── the design system ───────────────────────────────────────────────────────
// Read once and kept, because onInput runs on every keystroke. A theme or colourway
// switch reaches onInput as '__tokens', which drops the kept answers.

let _theme = null;

function hex(v) {
  if (typeof v !== 'string') return '';
  const s = v.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{8}$/.test(s)) return s.slice(0, 7);
  if (/^#[0-9a-f]{3}$/.test(s)) return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  return '';
}

function durationMs(v) {
  let n = null;
  let unit = 'ms';
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string') {
    const m = /^\s*(\d+(?:\.\d+)?|\.\d+)\s*(ms|s)\s*$/i.exec(v);
    if (m) { n = Number(m[1]); unit = m[2].toLowerCase(); }
  } else if (v && typeof v === 'object' && typeof v.value === 'number') {
    n = v.value;
    unit = v.unit === 's' ? 's' : 'ms';
  }
  if (n === null || !(n > 0)) return 0;
  return Math.min(4000, unit === 's' ? n * 1000 : n);
}

function curveCss(value) {
  let v = value;
  if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.timingFunction)) v = v.timingFunction;
  if (!Array.isArray(v) || v.length !== 4) return '';
  for (let i = 0; i < 4; i++) if (typeof v[i] !== 'number' || !Number.isFinite(v[i])) return '';
  if (v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) return '';
  return 'cubic-bezier(' + v.join(',') + ')';
}

async function readTheme() {
  if (_theme) return _theme;
  const t = { lead: '', onLead: '', partner: '', surface: '', text: '', muted: '', edge: '', unitMs: 0, blockMs: 0, ease: '' };
  if (typeof host !== 'undefined' && host && host.tokens && host.tokens.resolve) {
    const read = async (ref) => {
      try { return await host.tokens.resolve(ref); } catch { return null; }
    };
    t.lead = hex(await read('{color.semantic.primary}'));
    t.onLead = hex(await read('{color.semantic.on-primary}'));
    t.partner = hex(await read('{color.semantic.secondary}'));
    t.surface = hex(await read('{color.semantic.surface}'));
    t.text = hex(await read('{color.semantic.text}'));
    t.muted = hex(await read('{color.semantic.muted}'));
    t.edge = hex(await read('{color.semantic.edge}'));
    t.unitMs = durationMs(await read('{motion.duration.medium}'));
    t.blockMs = durationMs(await read('{motion.duration.long}'));
    t.ease = curveCss(await read('{motion.curve.emphasised}'));
  }
  _theme = t;
  return t;
}

function luminance(h) {
  const c = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)].map((x) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// The first candidate that clears `min` on `ground`, else whichever came closest. Given
// several grounds, a colour is worth its poorest reading.
function readable(candidates, ground, min) {
  const grounds = Array.isArray(ground) ? ground : [ground];
  let best = '';
  let bestScore = -1;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c) continue;
    const score = Math.min(...grounds.map((g) => contrast(c, g)));
    if (score >= min) return c;
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return best;
}

function mixHex(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  const out = [];
  for (let i = 1; i <= 5; i += 2) {
    const c1 = parseInt(a.slice(i, i + 2), 16);
    const c2 = parseInt(b.slice(i, i + 2), 16);
    out.push(Math.round(c1 + (c2 - c1) * k).toString(16).padStart(2, '0'));
  }
  return '#' + out.join('');
}

// ── a picture behind the words ──────────────────────────────────────────────

// The two extremes a picture can show through a colour laid over it at strength `a`.
function through(ground, a) {
  return [mixHex('#000000', ground, a), mixHex('#ffffff', ground, a)];
}

// The least colour that keeps `ink` readable over any picture, and never so little that
// a busy picture competes with the words.
function washStrength(ground, ink) {
  for (let a = 0.5; a < 0.94; a += 0.02) {
    if (Math.min(...through(ground, a).map((g) => contrast(ink, g))) >= 4.5) return Math.round(a * 100) / 100;
  }
  return 0.94;
}

// The part of the frame the card takes, in percent, by the frame's shape. A block sits in
// the corner the words start from and runs off two edges; a fade keeps one side solid.
function behindRegion(kind, ratio, rtl, photo) {
  let w = 100;
  let h = 100;
  if (kind === 'block') {
    if (ratio > 2.2) { w = photo ? 68 : 56; } else if (ratio > 1.15) { w = photo ? 74 : 62; h = 78; } else if (ratio > 0.85) { w = 84; h = 68; } else { w = 88; h = photo ? 64 : 56; }
  } else if (kind === 'fade') {
    if (ratio > 1.15) w = photo ? 74 : 64; else h = photo ? 70 : 60;
  }
  return { left: rtl ? 100 - w : 0, top: 100 - h, width: w, height: h };
}

function rgba(h, a) {
  return 'rgba(' + [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',') + ',' + a + ')';
}

function behindScene(kind, size, opts) {
  const box = behindRegion(kind, size.width / size.height, opts.rtl, opts.photo);
  const place = 'left:' + box.left + '%;top:' + box.top + '%;width:' + box.width + '%;height:' + box.height + '%';
  const a = kind === 'block' ? 1 : washStrength(opts.ground, opts.ink);
  const scene = { place: place, grounds: kind === 'block' ? opts.ground : [opts.ground].concat(through(opts.ground, a)), panel: '', wash: '' };
  if (kind === 'block') scene.panel = place + ';background:' + opts.ground;
  else if (kind === 'wash') scene.wash = 'background:' + rgba(opts.ground, a);
  else {
    const across = box.width < 100;
    const reach = across ? box.width : box.height;
    const to = across ? (opts.rtl ? 'to left' : 'to right') : 'to top';
    scene.wash = 'background:linear-gradient(' + to + ',' + rgba(opts.ground, Math.max(0.97, a)) + ' ' + Math.round(reach * 0.55) + '%,'
      + rgba(opts.ground, a) + ' ' + reach + '%,' + rgba(opts.ground, 0) + ' 100%)';
  }
  return scene;
}

// Compute the active background for a ground + style pair from design-system tokens.
function styleGroundColor(style, ground, t) {
  const base = ground === 'lead' ? t.lead : ground === 'ink' ? t.text : t.surface;
  if (!base) return '';
  if (style === 'sanctuary') {
    if (ground === 'paper') return mixHex(t.surface, t.muted || t.lead, 0.06);
    if (ground === 'ink') return mixHex(t.text, t.surface, 0.06);
    return mixHex(t.lead, t.text, 0.14);
  }
  if (style === 'tinted') {
    if (ground === 'paper') return mixHex(t.surface, t.lead, 0.11);
    if (ground === 'ink') return mixHex(t.text, t.lead, 0.22);
    return mixHex(t.lead, t.surface, 0.18);
  }
  return base;
}

// Aesthetic palette tokens for non-classic styles, keeping text at >= 4.5:1 contrast.
function stylePaletteVars(style, ground, t, over) {
  if (!t.surface || !t.text || !t.lead) return { css: '', bg: '' };
  const onLead = t.onLead || readable([t.surface, t.text, '#111111', '#ffffff'], t.lead, 4.5);
  const g = styleGroundColor(style, ground, t);
  const fallbackInks = ground === 'paper'
    ? [t.text, onLead, t.surface, '#111111', '#ffffff']
    : [onLead, t.surface, t.text, '#ffffff', '#111111'];
  const ink = readable(fallbackInks, g, 4.5);
  const on = over || g;
  const deco = readable(ground === 'lead' ? [t.partner, onLead, ink] : [t.lead, t.partner, ink], on, 3);
  const rule = style === 'contrast'
    ? ink
    : readable(ground === 'lead' ? [onLead, t.partner, ink] : [t.edge || t.muted, t.lead, ink], g, style === 'swiss' ? 2.4 : 1.7);
  const band = style === 'tinted'
    ? mixHex(g, deco, 0.18)
    : style === 'sanctuary'
      ? mixHex(g, deco, 0.14)
      : readable(ground === 'lead' ? [t.partner, onLead] : [t.lead, t.partner, ink], g, 1.6);
  const em = readable(ground === 'lead' ? [onLead, ink] : [t.lead, t.partner, ink], on, 4.5);
  const hlBg = ground === 'lead' ? onLead : readable([t.lead, t.partner, ink], on, 2.2);
  const hlInk = readable([onLead, t.lead, t.surface, t.text, '#111111', '#ffffff'], hlBg, 4.5);
  const accent = style === 'sanctuary' || style === 'editorial' ? deco : ink;
  const css = [
    '--qc-ground:' + g,
    '--qc-ink:' + ink,
    '--qc-accent:' + accent,
    '--qc-deco:' + deco,
    '--qc-rule:' + rule,
    '--qc-band:' + band,
    '--qc-em:' + em,
    '--qc-hl-bg:' + hlBg,
    '--qc-hl-ink:' + hlInk,
    '--qc-frame:' + (style === 'contrast' ? ink : rule),
  ].join(';');
  return { css: css, bg: g };
}

// The colours a new layout reads. Empty when the design system could not be read,
// and the stylesheet's own var() fallbacks draw the card instead.
function paletteVars(ground, t, emphasisOnly, over) {
  if (!t.surface || !t.text || !t.lead) return '';
  const onLead = t.onLead || readable([t.surface, t.text], t.lead, 4.5);
  const g = ground === 'lead' ? t.lead : ground === 'ink' ? t.text : t.surface;
  const ink = ground === 'lead' ? onLead : ground === 'ink' ? t.surface : t.text;
  const on = over || g;
  // Decoration is not text, so 3:1 is enough, and the lead colour leads where it can.
  const deco = readable(ground === 'lead' ? [t.partner, onLead] : [t.lead, t.partner, ink], on, 3);
  // The band behind a picture sits on the ground, and is decoration too.
  const band = readable(ground === 'lead' ? [t.partner, onLead] : [t.lead, t.partner, ink], g, 1.6);
  // An emphasised word is text, so it has to clear 4.5:1, or stay in the ink colour.
  const em = readable(ground === 'lead' ? [onLead] : ground === 'ink' ? [t.partner, t.lead, ink] : [t.text], on, 4.5);
  // A marker is a pair made to sit together: the lead and the colour on it, swapped
  // on the lead's own ground so it still shows.
  const hlBg = ground === 'lead' ? onLead : readable([t.lead, t.partner, ink], on, 2);
  const hlInk = hlBg === onLead ? t.lead : readable([onLead, t.surface, t.text], hlBg, 4.5);
  if (emphasisOnly) return '--qc-em:' + em;
  return ['--qc-deco:' + deco, '--qc-band:' + band, '--qc-em:' + em, '--qc-hl-bg:' + hlBg, '--qc-hl-ink:' + hlInk].join(';');
}

// ── Markdown ────────────────────────────────────────────────────────────────

function mdText(s) {
  return s.replace(/[\\`*_[\]<>#]/g, '\\$&');
}

// The quote as a block quotation with its source under it, for a page that sets its own type.
function quoteMarkdown(v) {
  const quote = clean(v.quote);
  const hit = findPhrase(quote, clean(v.phrase));
  const words = hit
    ? mdText(quote.slice(0, hit.start)) + '**' + mdText(quote.slice(hit.start, hit.end)) + '**' + mdText(quote.slice(hit.end))
    : mdText(quote);
  const name = clean(v.name);
  const work = clean(v.source);
  const comma = commaFor(name + clean(v.role) + work);
  const who = joinParts([name && '**' + mdText(name) + '**', mdText(clean(v.role))], comma);
  const where = joinParts([work && '*' + mdText(work) + '*', mdText(clean(v.publication)), mdText(clean(v.date))], comma);
  const link = clean(v.url);
  return joinParts([
    words.split('\n').map((line) => (line.trim() ? '> ' + line : '>')).join('\n'),
    joinParts([who, where], '  \n'),
    link && '<' + link.replace(/[<>\s]/g, encodeURIComponent) + '>',
  ], '\n\n') + '\n';
}

// ── the piece as a whole ────────────────────────────────────────────────────

// Whether a person has moved or zoomed the picture. Until then the layout places it.
function framed(f) {
  if (!f || typeof f !== 'object') return false;
  const rest = { zoom: 100, x: 50, y: 50, rotate: 0 };
  return Object.keys(rest).some((k) => typeof f[k] === 'number' && Number.isFinite(f[k]) && f[k] !== rest[k]);
}

function wordCount(quote) {
  const latin = quote.split(/\s+/).filter(Boolean).length;
  const cjk = (quote.match(new RegExp(CJK_RE.source, 'g')) || []).length;
  // Two CJK characters read about like one word.
  return latin + Math.ceil(cjk / 2);
}

// A title holds long enough to read twice: about a second for every four words, never
// under two seconds. Capped so a very long quote still makes a usable clip.
function holdMs(words) {
  return Math.round(Math.min(12000, Math.max(2000, (words / 4) * 1000)));
}

async function compute(model, canvasSize) {
  const v = inputs(model);
  const quote = clean(v.quote);
  const phrase = clean(v.phrase);
  const layout = String(v.layout || 'beside');
  const ground = own(GROUNDS, v.ground) ? v.ground : 'lead';
  const style = own(STYLES, v.style) ? v.style : 'classic';
  const isStyled = style !== 'classic';
  const motion = own(MOTIONS, v.motion) ? v.motion : 'none';
  const plain = v.ornament === 'plain';
  const isNew = own(GROW, layout);
  const marker = layout === 'marker';
  const wantsSplit = (motion === 'word' || motion === 'line') && !mixedDirection(quote);
  const built = quoteMarkup(quote, phrase, { split: wantsSplit, marker: marker });
  const src = sourceLines(v);
  const moving = motion !== 'none';
  const rtl = RTL_RE.test(quote);
  const pictured = !!(v.backdrop && v.backdrop.url);
  const theme = (isNew || moving || phrase || v.brandLogo || isStyled || pictured) ? await readTheme() : null;
  let logo = null;
  let logoStyle = '';
  if (v.brandLogo && theme) {
    const bg = isStyled
      ? styleGroundColor(style, ground, theme)
      : (ground === 'lead' ? theme.lead : ground === 'ink' ? theme.text : theme.surface);
    if (bg) logo = await resolveBrandLogo(luminance(bg) < 0.179, ground === 'lead');
    if (logo) {
      const shortSide = canvasSize && canvasSize.width > 0 && canvasSize.height > 0
        ? Math.min(canvasSize.width, canvasSize.height)
        : 1200;
      const metric = await resolveBrandLogoSize(v.logoSize || 'standard', shortSide, 'px');
      logoStyle = '--qc-logo-h:' + metric.css;
    }
  }
  brandLogoWarning(v.brandLogo && !logo);

  let scene = null;
  if (pictured) {
    const kind = own(BEHIND, v.behind) ? v.behind : 'block';
    const base = (ground === 'lead' ? theme.lead : ground === 'ink' ? theme.text : theme.surface);
    const g = (isStyled && styleGroundColor(style, ground, theme)) || base || BASE_GROUND[ground];
    const inks = ground === 'lead' ? [theme.onLead, theme.surface, theme.text] : ground === 'ink' ? [theme.surface] : [theme.text];
    const size = canvasSize && canvasSize.width > 0 && canvasSize.height > 0 ? canvasSize : { width: 1600, height: 1200 };
    const photo = !!(v.headshot && v.headshot.url) && (layout === 'beside' || layout === 'portrait');
    scene = behindScene(kind, size, { ground: g, ink: readable(inks.concat('#ffffff', '#111111'), g, 4.5), rtl: rtl, photo: photo });
  }

  const classes = [
    isStyled ? 'qc-style-' + style : '',
    isNew && rtl ? 'qc-rtl' : '',
    scene ? 'qc-over' : '',
    findPhrase(quote, phrase) && !marker ? 'qc-emphasis' : '',
    plain ? 'qc-plain' : '',
  ].filter(Boolean).join(' ');

  const words = wordCount(quote);
  const unitMs = theme?.unitMs || UNIT_MS;
  const blockMs = theme?.blockMs || BLOCK_MS;
  const stagger = built.units ? Math.min(STAGGER_MS, Math.floor(MAX_DEAL_MS / built.units)) : 0;
  const styleParts = [];
  if (isStyled && theme) {
    const sv = stylePaletteVars(style, ground, theme, scene && scene.grounds);
    if (sv.css) styleParts.push(sv.css);
  } else if ((isNew || phrase || scene) && theme) {
    const pv = paletteVars(ground, theme, !isNew && !scene, scene && scene.grounds);
    if (pv) styleParts.push(pv);
  }
  if (logoStyle) styleParts.push(logoStyle);
  if (scene) styleParts.push('--qc-accent:var(--qc-deco)', scene.place);

  return {
    quoteHtml: built.html,
    brandLogoUrl: logo ? logo.url : '',
    sourceHtml: src.sourceHtml,
    refHtml: layout === 'citation' ? src.refHtml : '',
    linkHtml: src.linkHtml,
    linkClass: rtl && layout !== 'centred' ? ' qc-link-end' : '',
    qcClass: classes,
    qcStyle: styleParts.join(';'),
    qcScene: scene ? { panel: scene.panel, wash: scene.wash } : null,
    // A picture beside the words is shown whole; everywhere else it fills its place.
    headshotFit: layout === 'beside' ? 'contain' : 'cover',
    qcHeadFramed: framed(v.headshotFraming),
    mdSource: quoteMarkdown(v),
    qcGrow: GROW[layout] || 0,
    qcGlyph: !plain && layout === 'glyph' ? (rtl ? '”' : '“') : '',
    qcRules: !plain && layout === 'pull',
    qcHideMark: isNew || plain,
    hasMotion: moving,
    playLabel: PLAY_LABEL,
    // The clip's length before layout says how many lines there are. The script
    // refines it once they exist.
    qcClipMs: moving ? blockMs + Math.max(blockMs, built.units * stagger + unitMs) + holdMs(words) : 0,
    qcMotionJson: moving ? JSON.stringify({
      motion: motion,
      unitMs: unitMs,
      blockMs: blockMs,
      staggerMs: stagger || STAGGER_MS,
      ease: theme?.ease || EASE,
      holdMs: holdMs(words),
    }).replace(/</g, '\\u003c') : '',
  };
}

function onInit(ctx) {
  return compute(ctx.model, ctx.canvasSize);
}

function onInput(ctx) {
  if (ctx.id === '__tokens') _theme = null;
  return compute(ctx.model, ctx.canvasSize);
}
