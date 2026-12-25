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

/**
 * Multi-Page PDF - hooks.
 *
 * The hook turns a cover + a flat list of content "blocks" + a back page into a
 * sequence of FIXED-SIZE page boxes. Each page box is exactly the export page
 * size (width/height come from the export bar, in CSS px), so the export bridge
 * can emit one true PDF page per box (it walks every [data-pdf-page] element -
 * see shells/web/src/bridge/export.js renderMultiPagePdf). Keeping each page's
 * height locked to the export height is what makes the browser lay content into
 * discrete pages and what makes every PDF page come out the right size.
 *
 * Pagination is done HERE, not in CSS, because hooks run before the DOM exists
 * and can't measure rendered height. Each block is given an integer row-span on
 * a 12-row, 2-column grid - estimated from its text/image content, or pinned by
 * the block's Height control. Blocks are then packed column-by-column; when a
 * page fills, a new one is created. A block can be Column (one grid column) or
 * Wide (spans both). The result is a `pages` array the template renders verbatim.
 *
 * No client JS ships in the canvas - layout is plain CSS grid driven by the
 * per-cell grid-column/grid-row the packer computes, so the live preview and the
 * vector PDF render identically.
 */

var ROWS = 12;                 // grid rows per content page
var SIZE_ROWS = { short: 3, medium: 5, tall: 8, full: ROWS };
// Multiplier applied to the cover / back logo box (its definite width AND height),
// so object-fit:contain scales the mark up or down while staying aspect-preserved.
// The template caps the box WIDTH at 100% (see .mpdf-cover-logo), so the larger
// steps grow mainly by giving the mark more VERTICAL space - a wide lockup can't
// spill past the page, and a tall / square logo gets the extra height to fill.
var LOGO_SCALE = { small: 0.72, medium: 1, large: 1.4, xlarge: 1.9, xxlarge: 2.5 };
var THEME_IDS = { system: 1, light: 1, dark: 1, sanctuary: 1, editorial: 1, swiss: 1, technical: 1 };
var PUB_THEMES = { sanctuary: 1, editorial: 1, swiss: 1, technical: 1 };
var THEME_META = {
  sanctuary: { kicker: 'Monograph', running: 'Monograph' },
  editorial: { kicker: 'Feature Edition', running: 'Editorial' },
  swiss: { kicker: 'Index 01', running: 'Grid Edition' },
  technical: { kicker: 'SPEC / REV 01', running: 'TECHNICAL SPEC' },
};

// ── helpers ──────────────────────────────────────────────────────────────────

function toInputs(model) {
  var o = {};
  model.forEach(function (i) { o[i.id] = i.value; });
  return o;
}
function num(v, d) { var x = Number(v); return isFinite(x) ? x : d; }
// === lolly:shared clamp - generated from community/_shared/math.js; edit there and run npm run sync:shared ===
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
// === /lolly:shared clamp ===
function str(v) { return (typeof v === 'string') ? v : (v == null ? '' : String(v)); }
function r2(x) { return Math.round(x * 100) / 100; }

// Colour values land in raw style attributes, so a crafted shared URL could try
// to break out of the attribute. Only let through hex / rgb(a) / hsl(a) / a few
// keywords; anything else falls back to the default.
var COLOUR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$|^(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)$/;
var COLOUR_WORDS = { transparent: 1, black: 1, white: 1, currentcolor: 1 };
function colour(v, fallback) {
  var s = str(v).trim();
  if (!s) return fallback;
  return (COLOUR_RE.test(s) || COLOUR_WORDS[s.toLowerCase()]) ? s : fallback;
}

// WCAG-ish luminance of a #hex, to pick a contrasting ink for a band.
function relLum(hex) {
  var s = str(hex).replace('#', '');
  var h = s.length === 3 ? s.replace(/(.)/g, '$1$1') : (s + '000000').slice(0, 6);
  function lin(i) { var v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  return 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
}
function isDark(hex) { return relLum(hex) < 0.5; }

// Resolve a catalog asset id → object URL (empty on failure / headless).
async function getAssetUrl(id) {
  try { var a = await host.assets.get(id); return (a && a.url) || ''; }
  catch (e) { if (host.log) host.log('warn', 'multi-page-pdf: asset unavailable', { id: id }); return ''; }
}
async function brandLogoUrl(dark) {
  var asset = await resolveBrandLogo(dark, false);
  return asset ? asset.url : '';
}

function refUrl(ref) {
  return (ref && typeof ref === 'object' && typeof ref.url === 'string') ? ref.url : '';
}
function refAspect(ref, fallback) {
  if (ref && typeof ref === 'object' && ref.width > 0 && ref.height > 0) return ref.height / ref.width;
  return fallback;
}

// ── the work ─────────────────────────────────────────────────────────────────

async function compute(model) {
  var inputs = toInputs(model);

  // Page size in CSS px (the export bar feeds width/height here). Each page box
  // is rendered at exactly this size; the PDF bridge converts px → points.
  var W = clamp(Math.round(num(inputs.width, 794)), 100, 8000);
  var H = clamp(Math.round(num(inputs.height, 1123)), 100, 8000);

  // Derived layout - all proportional to the page so A4/A5/Letter all look right.
  var rawTheme = str(inputs.theme) || 'system';
  var theme = THEME_IDS[rawTheme] ? rawTheme : 'system';
  var isPubTheme = !!PUB_THEMES[theme];
  var surfaceDensity = await toolSurface(inputs, {}, model);
  var spacingScale = Number(surfaceDensity.surfaceSpacing);
  var mxRatio = 0.085, myRatio = 0.07, cgRatio = 0.05, rgRatio = 0.018;
  if (theme === 'sanctuary') { mxRatio = 0.115; myRatio = 0.092; cgRatio = 0.064; rgRatio = 0.022; }
  else if (theme === 'editorial') { mxRatio = 0.08; myRatio = 0.068; cgRatio = 0.045; rgRatio = 0.02; }
  else if (theme === 'swiss') { mxRatio = 0.066; myRatio = 0.062; cgRatio = 0.036; rgRatio = 0.016; }
  else if (theme === 'technical') { mxRatio = 0.072; myRatio = 0.068; cgRatio = 0.04; rgRatio = 0.018; }
  var marginX = Math.round(W * mxRatio) * spacingScale;
  var marginY = Math.round(H * myRatio) * spacingScale;
  var footerH = Math.round(H * 0.035);
  var colGap  = Math.round(W * cgRatio);
  var rowGap  = Math.round(H * rgRatio);
  var contentW = W - 2 * marginX;
  // Leave a little slack above the footer so a full grid never collides with it.
  var contentH = H - 2 * marginY - footerH - Math.round(H * 0.02);
  var rowH = r2((contentH - (ROWS - 1) * rowGap) / ROWS);

  var bodySize    = clamp(Math.round(W * 0.0185), 9, 30);
  var headingSize = clamp(Math.round(W * 0.030), 12, 52);
  var captionSize = clamp(Math.round(W * 0.0155), 8, 24);
  var coverTitleSize = clamp(Math.round(W * 0.072), 20, 130);
  var coverSubSize   = clamp(Math.round(W * 0.030), 12, 54);
  var footerSize  = clamp(Math.round(W * 0.0135), 8, 20);

  // Logo sizing - scales the definite logo box on the cover and back page.
  var coverLogoScale = LOGO_SCALE[str(inputs.coverLogoSize)] || 1;
  var backLogoScale  = LOGO_SCALE[str(inputs.backLogoSize)] || 1;

  // Resolve roles in the document's selected mode and colourway.
  async function role(name, fallback) {
    if (!host || !host.tokens || !host.tokens.resolve) return fallback;
    try { return colour(await host.tokens.resolve('{color.semantic.' + name + '}', {}), fallback); }
    catch (e) { return fallback; }
  }
  var primary = await role('primary', '#16202b');
  var onPrimary = await role('on-primary', '#ffffff');
  var palette = surfaceDensity;
  var paper = palette.surfacePaper;
  var paperInk = palette.surfaceInk;
  var paperMuted = palette.surfaceMuted;
  // Colours / theme.
  var accent = palette.surfaceAccent;

  // Cover: the light/dark style sets the ink + logo variant; an optional custom
  // background colour overrides the style's default background.
  var groundMode = str(inputs.ground) || 'tint';
  var isStrictGround = groundMode === 'lead' || groundMode === 'ink';
  var defaultCoverBg = theme === 'dark' ? primary : paper;
  if (isPubTheme && !isStrictGround) {
    var paperLum = relLum(surfaceHex(paper, '#ffffff'));
    if (theme === 'sanctuary') {
      defaultCoverBg = paperLum >= 0.35 ? surfaceMix(paper, '#f5efe6', 0.55) : surfaceMix(paper, '#1e1a16', 0.45);
    } else if (theme === 'technical') {
      defaultCoverBg = surfaceMix(paper, paperInk, 0.035);
    }
  }
  var coverBg = colour(inputs.coverBg, defaultCoverBg);
  var coverBgHex = surfaceHex(coverBg, paper);
  var coverDark = isPubTheme
    ? surfaceContrast('#ffffff', coverBgHex) > surfaceContrast('#111111', coverBgHex)
    : theme === 'dark';
  var coverInk = surfaceReadable(coverDark ? onPrimary : paperInk, coverBgHex, [paperInk, onPrimary, '#111111', '#ffffff']);

  // Content pages follow the selected treatment and document mode.
  var paperHex = surfaceHex(paper, '#ffffff');
  var ink = isPubTheme ? surfaceReadable(paperInk, paperHex, [paperInk, onPrimary, '#111111', '#ffffff']) : paperInk;
  var muted = isPubTheme ? surfaceReadable(paperMuted, paperHex, [ink, paperInk, onPrimary, '#111111', '#ffffff']) : paperMuted;

  // Back page shares the cover's light/dark style (ink + logo variant), but keeps
  // its own optional custom background so the two cards can differ in colour.
  var backBg = colour(inputs.backBg, isPubTheme ? defaultCoverBg : (theme === 'dark' ? primary : paper));
  var backBgHex = surfaceHex(backBg, paper);
  var backDark = isPubTheme
    ? surfaceContrast('#ffffff', backBgHex) > surfaceContrast('#111111', backBgHex)
    : coverDark;
  var backInk = surfaceReadable(backDark ? onPrimary : paperInk, backBgHex, [paperInk, onPrimary, '#111111', '#ffffff']);
  var backMuted = isPubTheme
    ? surfaceReadable(surfaceMix(backInk, backBgHex, 0.25), backBgHex, [backInk, paperInk, onPrimary, '#111111', '#ffffff'])
    : (backDark ? onPrimary : paperMuted);
  var coverPalette, backPalette;
  var inputNotices = Object.assign({}, palette.inputNotices);
  if (palette.surfaceAccentText) {
    coverPalette = await toolSurface(inputs, {}, model, coverBg);
    backPalette = await toolSurface(inputs, {}, model, backBg);
    coverInk = coverPalette.surfaceInk;
    backInk = backPalette.surfaceInk;
    backMuted = backPalette.surfaceMuted;
    Object.assign(inputNotices, coverPalette.inputNotices, backPalette.inputNotices);
  }

  // ── per-block row-span estimate ──────────────────────────────────────────
  function estLines(text, w, fs) {
    var cpl = Math.max(6, Math.floor(w / (fs * 0.52)));
    var lines = 0;
    var paras = str(text).split('\n');
    for (var i = 0; i < paras.length; i++) {
      var ln = paras[i];
      if (ln.trim() === '') { lines += 0.6; continue; }   // blank line = paragraph gap
      lines += Math.max(1, Math.ceil(ln.length / cpl));
    }
    return Math.max(1, lines);
  }
  function estimateRows(b, isWide) {
    var colW = isWide ? contentW : Math.round((contentW - colGap) / 2);
    var padY = Math.round(H * 0.012) * 2 + Math.round(H * 0.01);
    var hh = b.heading ? (headingSize * 1.25 + Math.round(H * 0.012)) : 0;
    var contentPx;
    if (b.kind === 'image') {
      var imgH = Math.min(colW * b._ar, contentH * 0.85);
      contentPx = imgH + (b.caption ? estLines(b.caption, colW, captionSize) * captionSize * 1.4 + 8 : 0);
    } else {
      contentPx = estLines(b.body, colW, bodySize) * bodySize * 1.5;
    }
    var span = Math.ceil((hh + contentPx + padY) / (rowH + rowGap));
    return clamp(span, 1, ROWS);
  }
  function rowSpanOf(b, isWide) {
    if (b.size && SIZE_ROWS[b.size]) return clamp(SIZE_ROWS[b.size], 1, ROWS);
    return estimateRows(b, isWide);
  }

  // ── normalise blocks ─────────────────────────────────────────────────────
  var raw = Array.isArray(inputs.content) ? inputs.content : [];
  var blocks = [];
  for (var i = 0; i < raw.length; i++) {
    var d = raw[i] || {};
    var kind = str(d.kind) || 'text';
    var imgUrl = kind === 'image' ? refUrl(d.image) : '';
    var b = {
      idx: i,                 // index in the raw content array → sidebar block index
      kind: kind,
      heading: str(d.heading).trim(),
      body: kind === 'text' ? str(d.body) : '',
      imageUrl: imgUrl,
      caption: kind === 'image' ? str(d.caption) : '',
      width: str(d.width) === 'wide' ? 'wide' : 'column',
      size: str(d.size) || 'auto',
      brk: str(d.break) === 'page',
      _ar: refAspect(d.image, 0.62),
    };
    // Skip a block that is entirely empty (e.g. a freshly-added image block with
    // no picture yet) so it doesn't reserve a blank cell.
    if (b.kind === 'image' && !b.imageUrl && !b.heading && !b.caption) continue;
    if (b.kind === 'text' && !b.heading && !b.body.trim()) continue;
    blocks.push(b);
  }

  // ── pack blocks into 2-column pages ──────────────────────────────────────
  var contentPages = [];
  var pg = null;
  function newPage() { pg = { cells: [], col: [0, 0] }; contentPages.push(pg); return pg; }

  for (var k = 0; k < blocks.length; k++) {
    var blk = blocks[k];
    var isWide = blk.width === 'wide';
    var span = rowSpanOf(blk, isWide);
    if (!pg || blk.brk) newPage();

    var base, gridStyle;
    if (isWide) {
      base = Math.max(pg.col[0], pg.col[1]);
      if (base + span > ROWS) { newPage(); base = 0; }
      gridStyle = 'grid-column:1 / -1;grid-row:' + (base + 1) + ' / span ' + span + ';';
      pg.col[0] = pg.col[1] = base + span;
    } else {
      var c = pg.col[0] <= pg.col[1] ? 0 : 1;
      if (pg.col[c] + span > ROWS) {
        var other = c === 0 ? 1 : 0;
        if (pg.col[other] + span <= ROWS) c = other;
        else { newPage(); c = 0; }
      }
      base = pg.col[c];
      gridStyle = 'grid-column:' + (c + 1) + ';grid-row:' + (base + 1) + ' / span ' + span + ';';
      pg.col[c] = base + span;
    }

    pg.cells.push({
      blockIndex: blk.idx,            // → data-canvas-input="content:N" for click-to-focus
      cellNum: isPubTheme ? (k + 1 < 10 ? '0' + (k + 1) : String(k + 1)) : '',
      kind: blk.kind,
      isImage: blk.kind === 'image',
      heading: blk.heading,
      body: blk.body,
      imageUrl: blk.imageUrl,
      caption: blk.caption,
      gridStyle: gridStyle,
    });
  }

  // ── resolve cover / back assets ──────────────────────────────────────────
  var wantLogo = inputs.brandLogo !== false;
  var coverLogoUrl = refUrl(inputs.coverLogo) || (wantLogo ? await brandLogoUrl(coverDark) : '');
  var coverImageUrl = refUrl(inputs.coverImage);
  // Back logo follows the back page's own light/dark style: the brand's on-dark (knockout)
  // logo on a dark back so it stays legible, its on-light logo otherwise.
  var backLogoUrl = wantLogo ? await brandLogoUrl(backDark) : '';
  var backImageUrl = refUrl(inputs.backImage);

  // ── assemble the page list: cover, content pages, back ───────────────────
  var pages = [];
  pages.push({
    type: 'cover', isCover: true,
    coverTitle: str(inputs.coverTitle),
    coverSubtitle: str(inputs.coverSubtitle),
    coverText: str(inputs.coverText),
    coverLogoUrl: coverLogoUrl,
    coverImageUrl: coverImageUrl,
    hasHero: !!coverImageUrl,
  });
  for (var p = 0; p < contentPages.length; p++) {
    pages.push({ type: 'content', isContent: true, cells: contentPages[p].cells });
  }
  pages.push({
    type: 'back', isBack: true,
    backHeading: str(inputs.backHeading),
    backText: str(inputs.backText),
    backCompany: str(inputs.backCompany),
    backEmail: str(inputs.backEmail),
    backPhone: str(inputs.backPhone),
    backWebsite: str(inputs.backWebsite),
    aboutHeading: str(inputs.aboutHeading),
    aboutText: str(inputs.aboutText),
    backLogoUrl: backLogoUrl,
    backImageUrl: backImageUrl,
    hasHero: !!backImageUrl,
  });

  // Footer page numbering ("n / total"), shown on content + back pages.
  var total = pages.length;
  var docTitle = str(inputs.coverTitle);
  var meta = THEME_META[theme] || null;
  for (var q = 0; q < pages.length; q++) {
    pages[q].pageNo = q + 1;
    pages[q].pageTotal = total;
    pages[q].docTitle = docTitle;
    if (meta) {
      pages[q].isPubTheme = true;
      pages[q].coverKicker = meta.kicker;
      pages[q].runningLabel = meta.running;
    }
  }

  // CSS custom properties consumed by the template's <style> block.
  var docStyle = [
    '--pw:' + W + 'px', '--ph:' + H + 'px',
    '--margin-x:' + marginX + 'px', '--margin-y:' + marginY + 'px',
    '--footer-h:' + footerH + 'px',
    '--col-gap:' + colGap + 'px', '--row-gap:' + rowGap + 'px',
    '--row-h:' + rowH + 'px',
    '--accent:' + accent,
    '--paper:' + paper, '--ink:' + ink, '--muted:' + muted,
    '--cover-bg:' + coverBg, '--cover-ink:' + coverInk,
    '--back-bg:' + backBg, '--back-ink:' + backInk, '--back-muted:' + backMuted,
    '--body-size:' + bodySize + 'px', '--heading-size:' + headingSize + 'px',
    '--caption-size:' + captionSize + 'px',
    '--cover-title-size:' + coverTitleSize + 'px', '--cover-sub-size:' + coverSubSize + 'px',
    '--footer-size:' + footerSize + 'px',
    '--cover-logo-scale:' + coverLogoScale, '--back-logo-scale:' + backLogoScale,
  ].join(';');
  if (palette.surfaceAccentText) docStyle += [
    '', '--content-accent-text:' + palette.surfaceAccentText, '--edge:' + palette.surfaceEdge,
    '--cover-accent:' + coverPalette.surfaceAccent, '--cover-accent-text:' + coverPalette.surfaceAccentText,
    '--cover-edge:' + coverPalette.surfaceEdge,
    '--back-accent:' + backPalette.surfaceAccent, '--back-accent-text:' + backPalette.surfaceAccentText,
    '--back-edge:' + backPalette.surfaceEdge,
  ].join(';');
  if (isPubTheme) {
    var pubAccentHex = surfaceHex(accent, ink);
    var pubContentAccentText = surfaceContrast(pubAccentHex, paperHex) >= 4.5 ? pubAccentHex : ink;
    var pubCoverAccentText = surfaceContrast(pubAccentHex, coverBgHex) >= 4.5 ? pubAccentHex : coverInk;
    var pubBackAccentText = surfaceContrast(pubAccentHex, backBgHex) >= 4.5 ? pubAccentHex : backInk;
    docStyle += [
      '',
      '--edge-soft:' + surfaceMix(paperHex, ink, 0.16),
      '--cover-edge-soft:' + surfaceMix(coverBgHex, coverInk, 0.18),
      '--back-edge-soft:' + surfaceMix(backBgHex, backInk, 0.18),
      '--surface-tint:' + surfaceMix(paperHex, ink, 0.04),
      '--pub-accent-text:' + pubContentAccentText,
      '--pub-cover-accent-text:' + pubCoverAccentText,
      '--pub-back-accent-text:' + pubBackAccentText,
    ].join(';');
  }

  return {
    inputNotices: inputNotices,
    themeClass: theme,
    isPubTheme: isPubTheme,
    surfaceAccentText: palette.surfaceAccentText,
    _logoWarning: brandLogoWarning(wantLogo && (!coverLogoUrl || !backLogoUrl)),
    pages: pages,
    docStyle: docStyle,
    pageCount: total,
    mdSource: mpdfMarkdown(inputs, blocks),
  };
}

// ── blocks + cover/back → Markdown (the `md` export format) ──────────────────
// Block bodies are ALREADY markdown source (that's how they render via {{markdown}}),
// so md export is mostly a faithful re-assembly: cover title → H1, each content block
// → "## heading" + its body, images → ![caption](url), back matter after a rule.
function mpdfMarkdown(inputs, blocks) {
  var out = [];
  var push = function (s) { if (s && String(s).trim()) out.push(String(s).trim()); };
  push(str(inputs.coverTitle) && '# ' + str(inputs.coverTitle).trim());
  if (str(inputs.coverSubtitle).trim()) push('*' + str(inputs.coverSubtitle).trim() + '*');
  push(str(inputs.coverText));
  for (var i = 0; i < blocks.length; i++) {
    var b = blocks[i];
    if (b.kind === 'image') {
      // Only a real remote URL is portable in the exported .md. A web blob: URL is
      // session-scoped (dead once the file leaves the tab) and a CLI data: URL bloats
      // the file with base64 - for those, keep the caption instead of a bad link.
      if (b.imageUrl && /^https?:\/\//i.test(b.imageUrl)) push('![' + (b.caption || '') + '](' + b.imageUrl + ')');
      else if (b.caption) push('*' + b.caption + '*');
    } else {
      if (b.heading) push('## ' + b.heading);
      push(b.body);
    }
  }
  var back = [str(inputs.backHeading), str(inputs.backText), str(inputs.aboutHeading), str(inputs.aboutText)];
  if (back.some(function (s) { return s.trim(); })) {
    push('---');
    if (str(inputs.backHeading).trim()) push('## ' + str(inputs.backHeading).trim());
    push(str(inputs.backText));
    if (str(inputs.aboutHeading).trim()) push('## ' + str(inputs.aboutHeading).trim());
    push(str(inputs.aboutText));
  }
  return out.join('\n\n').replace(/\n{3,}/g, '\n\n') + '\n';
}

function onInit(ctx) { return compute(ctx.model); }
function onInput(ctx) { return compute(ctx.model); }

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
