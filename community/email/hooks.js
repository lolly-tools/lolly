/* global host */
/**
 * Email hooks.
 *
 * In Mock-up kind, reads sender, recipients, subject, message and attachments
 * into the logic-less template. In Newsletter, Offer and Announcement kinds,
 * builds table-based HTML, plain text and ZIP bundles through the shared
 * email-safe region. DOM-free and never throws during preview.
 */

var HEADER = /^\s*(?:\*\*|__)?(subject|to|cc|from)(?:\*\*|__)?\s*:\s*(?:\*\*|__)?\s*(.*?)\s*(?:\*\*|__)?\s*$/i;
var EMAIL_STYLES = { classic: true, sanctuary: true, editorial: true, swiss: true, bold: true, minimal: true };

function resolveEmailStyle(raw) {
  return EMAIL_STYLES[raw] ? raw : 'classic';
}

function emailStyleMeta(styleName, palette) {
  if (styleName === 'classic') {
    return { isStyledEmail: false, emailStyle: '', emailStyleVars: '' };
  }
  return {
    isStyledEmail: true,
    emailStyle: styleName,
    emailStyleVars: '--qe-panel:' + palette.surfacePanel
      + ';--qe-muted:' + palette.surfaceMuted
      + ';--qe-edge:' + palette.surfaceEdge
      + ';--qe-tint:' + palette.surfaceTint + ';',
  };
}

function applySendableEmailStyleHtml(html, styleName, palette) {
  if (!html || styleName === 'classic') return html;
  var card = palette.surfacePaper || '#ffffff';
  var panel = palette.surfacePanel || '#f8fafc';
  var ink = palette.surfaceInk || '#111827';
  var edge = palette.surfaceEdge || '#d1d5db';
  var accent = palette.surfaceAccent || '#2563eb';
  var onAccent = palette.surfaceOnAccent || '#ffffff';
  var outer = palette.surfaceGround && palette.surfaceGround !== 'transparent' ? palette.surfaceGround : '#f3f4f6';
  var serif = 'Georgia, &quot;Times New Roman&quot;, Times, serif';
  var out = String(html);

  if (styleName === 'sanctuary') {
    out = out.replace(
      'style="padding:24px 12px;background-color:' + outer + ';"',
      'style="padding:36px 16px;background-color:' + outer + ';"'
    );
    out = out.replace(
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:1px solid ' + edge + ';"',
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:1px solid ' + edge + ';border-radius:8px;overflow:hidden;"'
    );
    out = out.replace(
      'style="padding:24px 24px 12px 24px;background-color:' + card + ';"',
      'style="padding:36px 36px 14px 36px;background-color:' + card + ';"'
    );
    out = out.replace(
      /(<h1 style="margin:0;font-family:).*?(;font-size:)26px(;line-height:)1\.25(;font-weight:)700(;color:[^"]+;">)/,
      '$1' + serif + '$228px$31.28$4400$5'
    );
    out = out.replace(
      'style="padding:4px 24px 16px 24px;background-color:' + card + ';"',
      'style="padding:8px 36px 20px 36px;background-color:' + card + ';"'
    );
    out = out.replaceAll(
      'font-size:16px;line-height:1.55;color:' + ink + ';',
      'font-size:16px;line-height:1.68;color:' + ink + ';'
    );
    out = out.replaceAll(
      'style="padding:16px 24px;background-color:' + card + ';border-top:1px solid ' + edge + ';"',
      'style="padding:22px 36px;background-color:' + card + ';border-top:1px solid ' + edge + ';"'
    );
    out = out.replace(
      'style="padding:8px 24px 24px 24px;background-color:' + card + ';"',
      'style="padding:12px 36px 34px 36px;background-color:' + card + ';"'
    );
    out = out.replace(
      'style="background-color:' + accent + ';border-radius:6px;"',
      'style="background-color:' + accent + ';border-radius:999px;"'
    );
    out = out.replace(
      'style="padding:18px 24px;background-color:' + panel + ';border-top:1px solid ' + edge + ';"',
      'style="padding:24px 36px;background-color:' + panel + ';border-top:1px solid ' + edge + ';"'
    );
  } else if (styleName === 'editorial') {
    out = out.replace(
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:1px solid ' + edge + ';"',
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border-top:4px solid ' + accent + ';border-right:1px solid ' + edge + ';border-bottom:1px solid ' + edge + ';border-left:1px solid ' + edge + ';"'
    );
    out = out.replace(
      'style="padding:24px 24px 12px 24px;background-color:' + card + ';"',
      'style="padding:30px 28px 18px 28px;background-color:' + card + ';border-bottom:2px solid ' + ink + ';"'
    );
    out = out.replace(
      /(<h1 style="margin:0;font-family:).*?(;font-size:)26px(;line-height:)1\.25(;font-weight:)700(;color:[^"]+;">)/,
      '$1' + serif + '$230px$31.14$4700;letter-spacing:-0.015em$5'
    );
    out = out.replace(
      /(<h2 style="margin:0 0 6px 0;font-family:).*?(;font-size:)18px(;line-height:1\.3;font-weight:700;color:[^"]+;">)/g,
      '$1' + serif + '$221px$3'
    );
    out = out.replace(
      'style="padding:4px 24px 16px 24px;background-color:' + card + ';"',
      'style="padding:20px 28px 16px 28px;background-color:' + card + ';"'
    );
    out = out.replace(
      'style="background-color:' + accent + ';border-radius:6px;"',
      'style="background-color:' + accent + ';border-radius:0;"'
    );
    out = out.replace(
      'style="padding:18px 24px;background-color:' + panel + ';border-top:1px solid ' + edge + ';"',
      'style="padding:20px 28px;background-color:' + panel + ';border-top:2px solid ' + ink + ';"'
    );
  } else if (styleName === 'swiss') {
    out = out.replace(
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:1px solid ' + edge + ';"',
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border-top:4px solid ' + ink + ';border-right:1px solid ' + ink + ';border-bottom:1px solid ' + ink + ';border-left:1px solid ' + ink + ';"'
    );
    out = out.replace(
      'style="padding:24px 24px 12px 24px;background-color:' + card + ';"',
      'style="padding:26px 24px 18px 24px;background-color:' + card + ';border-bottom:1px solid ' + ink + ';"'
    );
    out = out.replace(
      /(<h1 style="margin:0;font-family:.*?;font-size:)26px(;line-height:)1\.25(;font-weight:)700(;color:[^"]+;">)/,
      '$128px$21.12$3800;letter-spacing:-0.025em$4'
    );
    out = out.replace(
      'style="padding:4px 24px 16px 24px;background-color:' + card + ';"',
      'style="padding:20px 24px 16px 24px;background-color:' + card + ';"'
    );
    out = out.replace(
      'style="background-color:' + accent + ';border-radius:6px;"',
      'style="background-color:' + accent + ';border-radius:0;"'
    );
    out = out.replaceAll(
      'border:1px solid ' + edge + ';',
      'border:1px solid ' + ink + ';'
    );
    out = out.replace(
      'style="padding:18px 24px;background-color:' + panel + ';border-top:1px solid ' + edge + ';"',
      'style="padding:18px 24px;background-color:' + panel + ';border-top:1px solid ' + ink + ';"'
    );
  } else if (styleName === 'bold') {
    out = out.replace(
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:1px solid ' + edge + ';"',
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:2px solid ' + accent + ';"'
    );
    out = out.replace(
      '<td bgcolor="' + card + '" style="padding:24px 24px 12px 24px;background-color:' + card + ';"><h1 style="margin:0;font-family:',
      '<td bgcolor="' + accent + '" style="padding:32px 28px 26px 28px;background-color:' + accent + ';"><h1 style="margin:0;font-family:'
    );
    out = out.replace(
      /(<td bgcolor="[^"]+" style="padding:32px 28px 26px 28px;background-color:[^"]+;"><h1 style="margin:0;font-family:.*?;font-size:)26px(;line-height:)1\.25(;font-weight:700;color:)[^"]+;">/,
      '$130px$21.15$3' + onAccent + ';">'
    );
    out = out.replace(
      'style="padding:4px 24px 16px 24px;background-color:' + card + ';"',
      'style="padding:24px 28px 16px 28px;background-color:' + card + ';"'
    );
    out = out.replace(
      'style="background-color:' + accent + ';border-radius:6px;"',
      'style="background-color:' + accent + ';border-radius:4px;"'
    );
  } else if (styleName === 'minimal') {
    out = out.replace(
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:1px solid ' + edge + ';"',
      'class="email-container" style="width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + card + ';border:0;"'
    );
    out = out.replace(
      'style="padding:24px 24px 12px 24px;background-color:' + card + ';"',
      'style="padding:34px 28px 14px 28px;background-color:' + card + ';"'
    );
    out = out.replace(
      /(<h1 style="margin:0;font-family:.*?;font-size:)26px(;line-height:)1\.25(;font-weight:)700(;color:[^"]+;">)/,
      '$124px$21.3$3500;letter-spacing:-0.01em$4'
    );
    out = out.replace(
      'style="padding:4px 24px 16px 24px;background-color:' + card + ';"',
      'style="padding:8px 28px 20px 28px;background-color:' + card + ';"'
    );
    out = out.replace(
      'style="padding:8px 24px 24px 24px;background-color:' + card + ';"',
      'style="padding:10px 28px 32px 28px;background-color:' + card + ';"'
    );
    out = out.replace(
      new RegExp('<td bgcolor="' + accent + '" style="background-color:' + accent + ';border-radius:6px;"><a ([^>]*?)color:' + onAccent + ';'),
      '<td bgcolor="' + ink + '" style="background-color:' + ink + ';border-radius:2px;"><a $1color:' + card + ';'
    );
    out = out.replace(
      'style="padding:18px 24px;background-color:' + panel + ';border-top:1px solid ' + edge + ';"',
      'style="padding:22px 28px;background-color:' + card + ';border-top:1px solid ' + edge + ';"'
    );
  }
  return out;
}

function applySendableEmailStyle(doc, styleName, palette) {
  if (styleName === 'classic') return doc;
  return {
    html: applySendableEmailStyleHtml(doc.html, styleName, palette),
    previewHtml: applySendableEmailStyleHtml(doc.previewHtml, styleName, palette),
    text: doc.text,
    errors: doc.errors,
    notices: doc.notices,
    zipAssets: doc.zipAssets,
  };
}

/** "Name <address>", "address" or "Name" as { name, address }. */
function person(raw) {
  var s = String(raw || '').trim().replace(/^["']|["']$/g, '');
  var m = /^(.*?)\s*<([^>]+)>\s*$/.exec(s);
  if (m) return { name: m[1].replace(/^["']|["']$/g, '').trim(), address: m[2].trim() };
  if (/^[^\s@]+@[^\s@]+$/.test(s)) return { name: '', address: s };
  return { name: s, address: '' };
}

/** A display name: the given name, else the address's local part in words. */
function displayName(p) {
  if (p.name) return p.name;
  var local = p.address.split('@')[0] || '';
  return local.split(/[._-]+/).filter(Boolean).map(function (w) { return w[0].toUpperCase() + w.slice(1); }).join(' ');
}

function initials(name) {
  var words = String(name).split(/\s+/).filter(function (w) { return /^[\p{L}\p{N}]/u.test(w); });
  var letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map(function (w) { return Array.from(w)[0].toUpperCase(); }).join('') || '?';
}

function splitPeople(raw) {
  return String(raw || '').split(/[,;]/).map(function (s) { return s.trim(); }).filter(Boolean).map(person);
}

/** Header lines at the top of the message fill the empty fields they name. */
function takeHeaders(body, fields) {
  var lines = String(body == null ? '' : body).replace(/\r\n?/g, '\n').split('\n');
  var i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  for (; i < lines.length; i++) {
    var m = HEADER.exec(lines[i]);
    if (!m) break;
    var key = m[1].toLowerCase();
    if (fields[key] || !m[2]) break;
    fields[key] = m[2];
    lines[i] = null;
  }
  return lines.filter(function (l) { return l !== null; }).join('\n').replace(/^\s*\n/, '').trim();
}

function scaleFor(chars) {
  if (chars <= 300) return 1.15;
  if (chars <= 650) return 1;
  if (chars <= 1100) return 0.88;
  if (chars <= 1700) return 0.78;
  return 0.68;
}

function compute(v) {
  var fields = { subject: String(v.heading || '').trim(), to: String(v.to || '').trim(), cc: '', from: String(v.from || '').trim() };
  var message = takeHeaders(v.body, fields);
  var sender = person(fields.from);
  var senderName = displayName(sender) || 'Unknown sender';
  var recipients = splitPeople(fields.to).map(displayName).filter(Boolean);
  var copied = splitPeople(fields.cc).map(displayName).filter(Boolean);
  var files = String(v.attachments || '').split(/[,\n]/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 6).map(function (name) {
    var ext = /\.([a-z0-9]{1,5})$/i.exec(name);
    return { name: name, ext: ext ? ext[1].toUpperCase() : 'FILE' };
  });
  var status = v.status === 'draft' || v.status === 'sent' ? v.status : 'received';
  return {
    senderName: senderName,
    senderAddress: sender.address,
    initials: initials(senderName),
    toText: recipients.join(', '),
    ccText: copied.join(', '),
    subjectText: fields.subject || '(no subject)',
    message: message,
    files: files,
    hasFiles: files.length > 0,
    statusLabel: status === 'draft' ? 'Draft' : status === 'sent' ? 'Sent' : '',
    isSent: status === 'sent',
    statusClass: 'is-' + status,
    scale: String(scaleFor(message.length)),
  };
}

function _args(model) {
  return Object.fromEntries(model.map(function (i) { return [i.id, i.value]; }));
}

async function readEmailToken(path) {
  try {
    var val = null;
    if (typeof host !== 'undefined' && host && host.tokens && typeof host.tokens.resolve === 'function') {
      val = await host.tokens.resolve('{' + path + '}');
    } else if (typeof host !== 'undefined' && host && host.tokens && typeof host.tokens.get === 'function') {
      var set = await host.tokens.get();
      if (set && typeof set.resolve === 'function') val = set.resolve('{' + path + '}');
    }
    if (typeof val === 'string') {
      var trimmed = val.trim();
      if (trimmed && trimmed.indexOf('{') === -1) return trimmed;
    }
    if (typeof val === 'boolean') return val;
  } catch (_) { /* Design system without email tokens still works. */ }
  return '';
}

async function readEmailTokens() {
  var results = await Promise.all([
    readEmailToken('email.organisation'),
    readEmailToken('email.address'),
    readEmailToken('email.linkDomains'),
    readEmailToken('email.imageBase'),
    readEmailToken('email.mergeWrap'),
    readEmailToken('email.linkDomainsStrict'),
    readEmailToken('typography.fontFamily.brand'),
    readEmailToken('font.family.sans'),
  ]);
  var locked = false;
  try {
    if (typeof host !== 'undefined' && host && host.tokens && typeof host.tokens.systems === 'function') {
      var systems = await host.tokens.systems();
      if (Array.isArray(systems)) {
        var active = systems.find(function (s) { return s && s.active; });
        if (active && active.locked) locked = true;
      }
    }
  } catch (_) { /* Optional systems list. */ }
  var organisation = typeof results[0] === 'string' ? results[0] : '';
  var address = typeof results[1] === 'string' ? results[1] : '';
  return {
    organisation: organisation,
    address: address,
    linkDomains: typeof results[2] === 'string' ? results[2] : '',
    imageBase: typeof results[3] === 'string' ? results[3] : '',
    mergeWrap: typeof results[4] === 'string' ? results[4] : '',
    linkDomainsStrict: results[5],
    fontFamily: (typeof results[6] === 'string' && results[6]) || (typeof results[7] === 'string' && results[7]) || '',
    senderManaged: Boolean(locked && (organisation || address)),
  };
}

async function resolveSendableContext(values, model, preview, zipMode, textOnly) {
  var palette = await toolSurface(values, {}, model);
  var tokens = await readEmailTokens();
  var isDark = surfaceContrast(palette.surfacePaper || '#ffffff', '#111111') < 4.5;
  var logoAsset = values.headerMode === 'image' || values.headerMode === 'none'
    ? null
    : await resolveBrandLogo(isDark, false);
  var rawDoc = emailBuildDocument(values, {
    preview: preview,
    zip: zipMode,
    textOnly: Boolean(textOnly),
    tokens: tokens,
    palette: palette,
    senderManaged: tokens.senderManaged,
    brandLogoUrl: logoAsset && logoAsset.url ? logoAsset.url : '',
    brandLogoAlt: (logoAsset && logoAsset.name) || tokens.organisation || '',
  });
  var styleName = resolveEmailStyle(values.style);
  var doc = applySendableEmailStyle(rawDoc, styleName, palette);
  return { palette: palette, tokens: tokens, doc: doc, styleName: styleName };
}

// biome-ignore lint/correctness/noUnusedVariables: The engine calls this named hook.
function onInit({ model }) {
  return surfaceRender(model);
}

// biome-ignore lint/correctness/noUnusedVariables: The engine calls this named hook.
function onInput({ model }) {
  return surfaceRender(model);
}

async function surfaceRender(model) {
  var values = _args(model);
  var styleName = resolveEmailStyle(values.style);
  var isSendable = Boolean(EMAIL_SENDABLE_KINDS[values.kind]);
  if (!isSendable) {
    var palette = await toolSurface(values, {}, model);
    return Object.assign(compute(values), palette, emailStyleMeta(styleName, palette), {
      isSendable: false,
      sendablePreviewHtml: '',
      senderManaged: false,
    });
  }
  var built = await resolveSendableContext(values, model, true, false);
  var mergedNotices = Object.assign({}, built.palette.inputNotices || {}, built.doc.notices || {});
  return Object.assign(compute(values), built.palette, emailStyleMeta(built.styleName, built.palette), {
    isSendable: true,
    sendablePreviewHtml: built.doc.previewHtml,
    senderManaged: built.tokens.senderManaged,
    inputNotices: mergedNotices,
  });
}

// biome-ignore lint/correctness/noUnusedVariables: The engine calls this named hook.
async function exportStill(ctx) {
  var values = _args(ctx.model);
  if (!EMAIL_SENDABLE_KINDS[values.kind]) return null;
  var fmt = ctx.format;
  if (fmt !== 'html' && fmt !== 'txt' && fmt !== 'zip') return null;
  if (fmt === 'zip' && ctx.opts && (ctx.opts.password || ctx.opts.strongPassword)) {
    throw new Error('Email ZIP export cannot be password protected. Clear the password to export.');
  }
  var built = await resolveSendableContext(values, ctx.model, false, fmt === 'zip', fmt === 'txt');
  if (built.doc.errors.length > 0) {
    throw new Error(built.doc.errors.map(function (e) { return e.message; }).join(' '));
  }
  if (fmt === 'html') {
    return { bytes: emailUtf8(built.doc.html), mime: 'text/html; charset=utf-8' };
  }
  if (fmt === 'txt') {
    return { bytes: emailUtf8(built.doc.text), mime: 'text/plain; charset=utf-8' };
  }
  var files = [
    { name: 'email.html', bytes: emailUtf8(built.doc.html) },
    { name: 'email.txt', bytes: emailUtf8(built.doc.text) },
  ];
  var assetReader = ctx.host && ctx.host.assets && typeof ctx.host.assets.bytes === 'function'
    ? ctx.host.assets.bytes
    : null;
  for (var i = 0; i < built.doc.zipAssets.length; i++) {
    var item = built.doc.zipAssets[i];
    if (!assetReader) {
      throw new Error('This host cannot read picture bytes for a ZIP export.');
    }
    var bytes = await assetReader(item.url);
    files.push({ name: item.name, bytes: bytes });
  }
  return { bytes: emailZipStore(files), mime: 'application/zip' };
}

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

// === lolly:shared email-safe - generated from community/_shared/email-safe.js; edit there and run pnpm run sync:shared ===
/* global host */
/**
 * DOM-free email builder for sendable Email kinds (newsletter, offer, announcement).
 * Produces table-based HTML with inline styles from a closed allowlist of elements
 * and attributes, a matching plain-text part and a deterministic store-only ZIP.
 */

var EMAIL_SENDABLE_KINDS = { newsletter: true, offer: true, announcement: true };

var EMAIL_SAFE_ELEMENTS = {
  html: true, head: true, meta: true, title: true, style: true, body: true,
  table: true, tbody: true, tr: true, td: true, div: true, p: true,
  h1: true, h2: true, h3: true, a: true, img: true, strong: true, em: true,
  ul: true, ol: true, li: true, br: true, span: true, hr: true,
};

var EMAIL_SAFE_ATTRS = {
  lang: true, charset: true, name: true, content: true, 'http-equiv': true,
  role: true, width: true, height: true, cellpadding: true, cellspacing: true,
  border: true, align: true, valign: true, bgcolor: true, style: true,
  class: true, href: true, src: true, alt: true, target: true, rel: true,
};

function emailEsc(raw) {
  return String(raw == null ? '' : raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function emailTag(name, attrs, inner) {
  if (!EMAIL_SAFE_ELEMENTS[name]) return '';
  var out = '<' + name;
  if (attrs) {
    var keys = Object.keys(attrs);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = attrs[k];
      if (!EMAIL_SAFE_ATTRS[k] || v == null || v === '') continue;
      if (k.slice(0, 2).toLowerCase() === 'on') continue;
      out += ' ' + k + '="' + emailEsc(v) + '"';
    }
  }
  if (name === 'meta' || name === 'img' || name === 'br' || name === 'hr') {
    return out + '>';
  }
  return out + '>' + (inner == null ? '' : inner) + '</' + name + '>';
}

function emailUtf8(str) {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(str));
  var s = unescape(encodeURIComponent(String(str)));
  var bytes = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

function emailParseMergeFields(raw) {
  var declared = {};
  var samples = {};
  var parts = String(raw || '').split(/[,\n]+/);
  for (var i = 0; i < parts.length; i++) {
    var item = parts[i].trim();
    if (!item) continue;
    var eq = item.indexOf('=');
    var key = (eq >= 0 ? item.slice(0, eq) : item).trim();
    var val = eq >= 0 ? item.slice(eq + 1).trim() : '';
    if (!/^[a-zA-Z0-9_.-]+$/.test(key)) continue;
    declared[key] = true;
    samples[key] = val || '[' + key + ']';
  }
  return { declared: declared, samples: samples };
}

function emailParseMergeWrap(raw) {
  var s = String(raw || '').trim();
  if (!s) return ['{{', '}}'];
  var space = s.indexOf(' ');
  if (space > 0) {
    var open = s.slice(0, space).trim();
    var close = s.slice(space + 1).trim();
    if (open && close) return [open, close];
  }
  if (s.length >= 2 && s.length % 2 === 0) {
    return [s.slice(0, s.length / 2), s.slice(s.length / 2)];
  }
  return ['{{', '}}'];
}

function emailCheckMergeFields(text, inputId, inputLabel, merge, issues) {
  var str = String(text || '');
  var re = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  var m;
  while ((m = re.exec(str)) !== null) {
    var name = m[1];
    if (!merge.declared[name]) {
      issues.errors.push({
        input: inputId,
        message: inputLabel + ' uses undeclared merge field "{{' + name + '}}". Declare this name in Merge fields first.',
      });
    }
  }
}

function emailRenderMerge(text, preview, merge, wrap) {
  return String(text == null ? '' : text).replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, function (full, name) {
    if (!merge.declared[name]) return full;
    if (preview) return merge.samples[name];
    return wrap[0] + name + wrap[1];
  });
}

function emailParseDomains(raw) {
  return String(raw || '')
    .split(/[,\s]+/)
    .map(function (d) { return d.trim().toLowerCase().replace(/^\.+|\.+$/g, ''); })
    .filter(Boolean);
}

function emailExtractHost(url) {
  var m = /^https:\/\/([^/?#:]+)(?::\d+)?(?:[/?#]|$)/i.exec(String(url || '').trim());
  return m ? m[1].toLowerCase() : '';
}

function emailHostMatchesDomains(hostname, domains) {
  if (!hostname || !domains.length) return true;
  for (var i = 0; i < domains.length; i++) {
    var d = domains[i];
    if (hostname === d || hostname.slice(-(d.length + 1)) === '.' + d) return true;
  }
  return false;
}

function emailNormalizeUrlForCompare(raw) {
  return String(raw || '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

function emailLooksLikeUrl(text) {
  var s = String(text || '').trim();
  if (/^https?:\/\//i.test(s) || /^www\./i.test(s)) return true;
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?:\/[^\s]*)?$/i.test(s);
}

function emailIsMergeOnly(raw) {
  return /^\{\{\s*[a-zA-Z0-9_.-]+\s*\}\}$/.test(String(raw || '').trim());
}

function emailValidateLink(url, label, inputId, inputLabel, ctx, issues) {
  var trimmed = String(url || '').trim();
  if (!trimmed) return '';
  emailCheckMergeFields(trimmed, inputId, inputLabel, ctx.merge, issues);
  var isMerge = emailIsMergeOnly(trimmed);
  var isHttps = /^https:\/\/[^\s]+$/i.test(trimmed);
  var isMailto = /^mailto:[^\s@]+@[^\s@]+$/i.test(trimmed);
  if (!isMerge && !isHttps && !isMailto) {
    issues.errors.push({
      input: inputId,
      message: inputLabel + ' must use https://, mailto: or a declared merge field.',
    });
    return '';
  }
  var cleanLabel = String(label || '').trim();
  if (cleanLabel && emailLooksLikeUrl(cleanLabel) && !isMerge) {
    if (emailNormalizeUrlForCompare(cleanLabel) !== emailNormalizeUrlForCompare(trimmed)) {
      issues.errors.push({
        input: inputId,
        message: inputLabel + ' has visible link text "' + cleanLabel + '" that does not match its target "' + trimmed + '".',
      });
    }
  }
  if (isHttps && ctx.linkDomains.length > 0) {
    var hostname = emailExtractHost(trimmed);
    if (!emailHostMatchesDomains(hostname, ctx.linkDomains)) {
      var msg = 'Link host "' + hostname + '" is outside this design system\'s listed domains (' + ctx.linkDomains.join(', ') + ').';
      if (!issues.notices[inputId]) issues.notices[inputId] = { tone: 'warning', text: msg };
      if (ctx.strictLinkDomains) {
        issues.errors.push({ input: inputId, message: inputLabel + ': ' + msg });
      }
    }
  }
  return trimmed;
}

function emailResolveImageSrc(rawSrc, ctx) {
  var s = String(rawSrc || '').trim();
  if (!s) return '';
  if (/^https:\/\/[^\s]+$/i.test(s)) return s;
  if (/^(?:javascript|data|vbscript|http):/i.test(s)) return null;
  if (ctx.imageBase) {
    var base = ctx.imageBase.replace(/\/+$/, '');
    var rel = s.replace(/^\/+/, '');
    if (/^https:\/\//i.test(base)) return base + '/' + rel;
  }
  return null;
}

function emailRenderInlineMarkdown(line, inputId, inputLabel, ctx, issues, preview) {
  var tokens = [];
  var re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  var last = 0;
  var m;
  var htmlOut = '';
  var textOut = '';
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      var plain = line.slice(last, m.index);
      var renderedPlain = emailRenderMerge(plain, preview, ctx.merge, ctx.mergeWrap);
      htmlOut += emailEsc(renderedPlain);
      textOut += renderedPlain;
    }
    if (m[1] !== undefined && m[2] !== undefined) {
      var rawLabel = m[1];
      var rawHref = m[2].trim();
      var validHref = emailValidateLink(rawHref, rawLabel, inputId, inputLabel, ctx, issues);
      var dispLabel = emailRenderMerge(rawLabel, preview, ctx.merge, ctx.mergeWrap);
      var dispHref = emailRenderMerge(validHref || rawHref, preview, ctx.merge, ctx.mergeWrap);
      if (validHref) {
        htmlOut += emailTag('a', {
          href: dispHref,
          style: 'color:' + ctx.colors.link + ';text-decoration:underline;',
          target: '_blank',
          rel: 'noopener noreferrer',
        }, emailEsc(dispLabel));
        textOut += dispLabel + ': ' + dispHref;
      } else {
        htmlOut += emailEsc(dispLabel);
        textOut += dispLabel;
      }
    } else if (m[3] !== undefined) {
      var bold = emailRenderMerge(m[3], preview, ctx.merge, ctx.mergeWrap);
      htmlOut += emailTag('strong', { style: 'font-weight:700;' }, emailEsc(bold));
      textOut += bold;
    } else if (m[4] !== undefined) {
      var ital = emailRenderMerge(m[4], preview, ctx.merge, ctx.mergeWrap);
      htmlOut += emailTag('em', { style: 'font-style:italic;' }, emailEsc(ital));
      textOut += ital;
    }
    last = re.lastIndex;
  }
  if (last < line.length) {
    var tail = emailRenderMerge(line.slice(last), preview, ctx.merge, ctx.mergeWrap);
    htmlOut += emailEsc(tail);
    textOut += tail;
  }
  tokens.push(htmlOut, textOut);
  return { html: tokens[0], text: tokens[1] };
}

function emailRenderMarkdown(raw, inputId, inputLabel, ctx, issues, preview) {
  var src = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').trim();
  if (!src) return { html: '', text: '' };
  emailCheckMergeFields(src, inputId, inputLabel, ctx.merge, issues);
  var lines = src.split('\n');
  var htmlBlocks = [];
  var textBlocks = [];
  var listType = null;
  var listHtml = [];
  var listText = [];
  var paraLines = [];

  function flushPara() {
    if (!paraLines.length) return;
    var partsHtml = [];
    var partsText = [];
    for (var p = 0; p < paraLines.length; p++) {
      var r = emailRenderInlineMarkdown(paraLines[p], inputId, inputLabel, ctx, issues, preview);
      partsHtml.push(r.html);
      partsText.push(r.text);
    }
    htmlBlocks.push(emailTag('p', {
      style: 'margin:0 0 14px 0;font-family:' + ctx.fontStack + ';font-size:16px;line-height:1.55;color:' + ctx.colors.ink + ';',
    }, partsHtml.join(emailTag('br'))));
    textBlocks.push(partsText.join('\n'));
    paraLines = [];
  }

  function flushList() {
    if (!listType || !listHtml.length) return;
    htmlBlocks.push(emailTag(listType, {
      style: 'margin:0 0 14px 0;padding-left:22px;font-family:' + ctx.fontStack + ';font-size:16px;line-height:1.55;color:' + ctx.colors.ink + ';',
    }, listHtml.join('')));
    textBlocks.push(listText.join('\n'));
    listType = null;
    listHtml = [];
    listText = [];
  }

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    var hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (hMatch) {
      flushPara();
      flushList();
      var level = hMatch[1].length;
      var tag = level === 1 ? 'h2' : 'h3';
      var size = level === 1 ? '20px' : '17px';
      var hRes = emailRenderInlineMarkdown(hMatch[2], inputId, inputLabel, ctx, issues, preview);
      htmlBlocks.push(emailTag(tag, {
        style: 'margin:18px 0 10px 0;font-family:' + ctx.fontStack + ';font-size:' + size + ';line-height:1.3;font-weight:700;color:' + ctx.colors.ink + ';',
      }, hRes.html));
      textBlocks.push(hRes.text.toUpperCase());
      continue;
    }
    var ulMatch = /^[-*]\s+(.+)$/.exec(line);
    if (ulMatch) {
      flushPara();
      if (listType && listType !== 'ul') flushList();
      listType = 'ul';
      var uRes = emailRenderInlineMarkdown(ulMatch[1], inputId, inputLabel, ctx, issues, preview);
      listHtml.push(emailTag('li', { style: 'margin:0 0 6px 0;' }, uRes.html));
      listText.push('- ' + uRes.text);
      continue;
    }
    var olMatch = /^\d+\.\s+(.+)$/.exec(line);
    if (olMatch) {
      flushPara();
      if (listType && listType !== 'ol') flushList();
      listType = 'ol';
      var oRes = emailRenderInlineMarkdown(olMatch[1], inputId, inputLabel, ctx, issues, preview);
      listHtml.push(emailTag('li', { style: 'margin:0 0 6px 0;' }, oRes.html));
      listText.push(String(listText.length + 1) + '. ' + oRes.text);
      continue;
    }
    flushList();
    paraLines.push(line);
  }
  flushPara();
  flushList();
  return { html: htmlBlocks.join('\n'), text: textBlocks.join('\n\n') };
}

function emailPictureHtml(src, alt, width, height, preview, colors, fontStack) {
  if (preview && /^https?:\/\//i.test(src)) {
    return emailTag('table', {
      role: 'presentation',
      width: '100%',
      cellpadding: '0',
      cellspacing: '0',
      border: '0',
      bgcolor: colors.panel,
      style: 'width:100%;border-collapse:collapse;background-color:' + colors.panel + ';border:1px dashed ' + colors.edge + ';',
    }, emailTag('tr', null, emailTag('td', {
      align: 'center',
      valign: 'middle',
      style: 'padding:20px 14px;font-family:' + fontStack + ';font-size:13px;line-height:1.4;color:' + colors.muted + ';',
    }, emailEsc(alt || 'Remote picture'))));
  }
  return emailTag('img', {
    src: src,
    alt: alt,
    width: String(width),
    height: String(height),
    style: 'display:block;border:0;outline:none;text-decoration:none;width:100%;max-width:' + width + 'px;height:auto;',
  });
}

function emailTableRows(tableVal) {
  if (!tableVal || typeof tableVal !== 'object' || !Array.isArray(tableVal.rows)) return { columns: [], rows: [] };
  var cols = Array.isArray(tableVal.columns) ? tableVal.columns.map(function (c) { return String(c || '').trim().toLowerCase(); }) : [];
  return { columns: cols, rows: tableVal.rows };
}

function emailCell(row, cols, names, fallbackIndex) {
  for (var n = 0; n < names.length; n++) {
    var idx = cols.indexOf(names[n]);
    if (idx >= 0 && idx < row.length) return String(row[idx] == null ? '' : row[idx]).trim();
  }
  if (fallbackIndex >= 0 && fallbackIndex < row.length) return String(row[fallbackIndex] == null ? '' : row[fallbackIndex]).trim();
  return '';
}

function emailSanitizeFontFace(raw) {
  var s = String(raw || '').trim();
  if (!s || /url\s*\(|@import|;|<|>|\{/i.test(s)) return '';
  return s.replace(/["']/g, '').trim();
}

function emailBuildHeader(v, ctx, issues, preview, zipMode) {
  var mode = v.headerMode === 'image' || v.headerMode === 'none' ? v.headerMode : 'logo';
  if (mode === 'none') return '';
  if (mode === 'image') {
    var rawAddr = String(v.headerImage || '').trim();
    var alt = String(v.headerAlt || '').trim();
    var assetUrl = v.headerAsset && typeof v.headerAsset === 'object' && v.headerAsset.url ? String(v.headerAsset.url) : '';
    var finalSrc = '';
    if (rawAddr) {
      var resolved = emailResolveImageSrc(rawAddr, ctx);
      if (!resolved) {
        issues.errors.push({ input: 'headerImage', message: 'Header picture address must be an https:// address.' });
      } else {
        finalSrc = resolved;
      }
    } else if (assetUrl) {
      if (zipMode) {
        finalSrc = 'images/header.png';
        ctx.zipAssets.push({ name: 'images/header.png', url: assetUrl });
      } else if (preview || ctx.textOnly) {
        finalSrc = assetUrl;
      } else if (/^https:\/\//i.test(assetUrl)) {
        finalSrc = assetUrl;
      } else if (ctx.imageBase && /^https:\/\//i.test(ctx.imageBase)) {
        finalSrc = ctx.imageBase.replace(/\/+$/, '') + '/header.png';
      } else {
        issues.errors.push({
          input: 'headerImage',
          message: 'Header picture needs an https:// address, an email.imageBase token, or a ZIP export.',
        });
      }
    } else {
      issues.errors.push({ input: 'headerImage', message: 'Header picture address is empty. Add an https:// address or choose a picture.' });
    }
    if (!alt) {
      issues.errors.push({ input: 'headerAlt', message: 'Header alt text is required when a header picture is shown.' });
    }
    if (!finalSrc) return '';
    return emailTag('tr', null, emailTag('td', {
      bgcolor: ctx.colors.card,
      style: 'padding:0;background-color:' + ctx.colors.card + ';',
    }, emailPictureHtml(finalSrc, alt, 600, 240, preview, ctx.colors, ctx.fontStack)));
  }
  var logoUrl = ctx.brandLogoUrl || '';
  var logoAlt = ctx.brandLogoAlt || ctx.organisation || 'Logo';
  var logoHtml = '';
  if (logoUrl) {
    var exportLogoSrc = '';
    if (zipMode) {
      exportLogoSrc = 'images/logo.png';
      ctx.zipAssets.push({ name: 'images/logo.png', url: logoUrl });
    } else if (preview) {
      exportLogoSrc = logoUrl;
    } else if (/^https:\/\//i.test(logoUrl)) {
      exportLogoSrc = logoUrl;
    } else if (ctx.imageBase && /^https:\/\//i.test(ctx.imageBase)) {
      exportLogoSrc = ctx.imageBase.replace(/\/+$/, '') + '/logo.png';
    }
    if (exportLogoSrc && !/\.svg(?:[?#]|$)/i.test(exportLogoSrc)) {
      logoHtml = emailPictureHtml(exportLogoSrc, logoAlt, 160, 48, preview, ctx.colors, ctx.fontStack);
    }
  }
  if (!logoHtml) {
    var brandLabel = ctx.organisation || 'Lolly Demo';
    logoHtml = emailTag('span', {
      style: 'font-family:' + ctx.fontStack + ';font-size:18px;font-weight:700;color:' + ctx.colors.ink + ';',
    }, emailEsc(brandLabel));
  }
  return emailTag('tr', null, emailTag('td', {
    bgcolor: ctx.colors.logoGround,
    style: 'padding:20px 24px;background-color:' + ctx.colors.logoGround + ';border-bottom:1px solid ' + ctx.colors.edge + ';',
  }, logoHtml));
}

function emailBuildStories(v, ctx, issues, preview) {
  var table = emailTableRows(v.stories);
  if (!table.rows.length) return { html: '', text: '' };
  var rowsHtml = [];
  var textParts = [];
  for (var i = 0; i < table.rows.length; i++) {
    var row = table.rows[i];
    if (!Array.isArray(row)) continue;
    var title = emailCell(row, table.columns, ['title', 'heading', 'story'], 0);
    var summary = emailCell(row, table.columns, ['summary', 'body', 'description'], 1);
    var link = emailCell(row, table.columns, ['link', 'url', 'href'], 2);
    var picture = emailCell(row, table.columns, ['picture', 'image', 'photo'], 3);
    var alt = emailCell(row, table.columns, ['alt', 'alt text', 'alttext'], 4);
    if (!title && !summary && !link && !picture) continue;
    emailCheckMergeFields(title, 'stories', 'Stories', ctx.merge, issues);
    emailCheckMergeFields(summary, 'stories', 'Stories', ctx.merge, issues);
    var validLink = link ? emailValidateLink(link, title || link, 'stories', 'Stories', ctx, issues) : '';
    var picHtml = '';
    if (picture) {
      var picSrc = emailResolveImageSrc(picture, ctx);
      if (!picSrc) {
        issues.errors.push({ input: 'stories', message: 'Story row ' + (i + 1) + ' picture must use an https:// address.' });
      }
      if (!alt) {
        issues.errors.push({ input: 'stories', message: 'Story row ' + (i + 1) + ' picture needs alt text.' });
      }
      if (picSrc) {
        picHtml = emailTag('div', { style: 'margin:0 0 12px 0;' }, emailPictureHtml(picSrc, alt, 552, 240, preview, ctx.colors, ctx.fontStack));
      }
    }
    var dispTitle = emailRenderMerge(title, preview, ctx.merge, ctx.mergeWrap);
    var dispSummary = emailRenderMerge(summary, preview, ctx.merge, ctx.mergeWrap);
    var dispLink = validLink ? emailRenderMerge(validLink, preview, ctx.merge, ctx.mergeWrap) : '';
    var inner = picHtml;
    if (dispTitle) {
      inner += emailTag('h2', {
        style: 'margin:0 0 6px 0;font-family:' + ctx.fontStack + ';font-size:18px;line-height:1.3;font-weight:700;color:' + ctx.colors.ink + ';',
      }, emailEsc(dispTitle));
    }
    if (dispSummary) {
      inner += emailTag('p', {
        style: 'margin:0 0 8px 0;font-family:' + ctx.fontStack + ';font-size:15px;line-height:1.5;color:' + ctx.colors.ink + ';',
      }, emailEsc(dispSummary));
    }
    if (dispLink) {
      inner += emailTag('p', { style: 'margin:0;' }, emailTag('a', {
        href: dispLink,
        style: 'font-family:' + ctx.fontStack + ';font-size:14px;font-weight:700;color:' + ctx.colors.link + ';text-decoration:underline;',
        target: '_blank',
        rel: 'noopener noreferrer',
      }, emailEsc(dispTitle ? 'Read: ' + dispTitle : 'Read story')));
    }
    rowsHtml.push(emailTag('tr', null, emailTag('td', {
      bgcolor: ctx.colors.card,
      style: 'padding:16px 24px;background-color:' + ctx.colors.card + ';border-top:1px solid ' + ctx.colors.edge + ';',
    }, inner)));
    var tLines = [];
    if (dispTitle) tLines.push(dispTitle);
    if (dispSummary) tLines.push(dispSummary);
    if (dispLink) tLines.push((dispTitle || 'Read story') + ': ' + dispLink);
    textParts.push(tLines.join('\n'));
  }
  return { html: rowsHtml.join('\n'), text: textParts.join('\n\n') };
}

function emailBuildTiles(v, ctx, issues, preview) {
  var table = emailTableRows(v.tiles);
  if (!table.rows.length) return { html: '', text: '' };
  var colsPerRow = v.tileColumns === '3' || v.tileColumns === 3 ? 3 : 2;
  var capRaw = Number(v.tileRowCap);
  var rowCap = Number.isFinite(capRaw) && capRaw >= 1 ? Math.min(24, Math.floor(capRaw)) : 6;
  var maxTiles = colsPerRow * rowCap;
  var items = [];
  for (var i = 0; i < table.rows.length; i++) {
    var row = table.rows[i];
    if (!Array.isArray(row)) continue;
    var brand = emailCell(row, table.columns, ['brand'], 0);
    var name = emailCell(row, table.columns, ['name', 'title', 'product'], 1);
    var price = emailCell(row, table.columns, ['price'], 2);
    var unit = emailCell(row, table.columns, ['unit price', 'unit', 'unitprice'], 3);
    var dates = emailCell(row, table.columns, ['dates', 'date', 'valid'], 4);
    var link = emailCell(row, table.columns, ['link', 'url', 'href'], 5);
    var picture = emailCell(row, table.columns, ['picture', 'image', 'photo'], 6);
    var alt = emailCell(row, table.columns, ['alt', 'alt text', 'alttext'], 7);
    if (!brand && !name && !price && !picture) continue;
    items.push({ index: i + 1, brand: brand, name: name, price: price, unit: unit, dates: dates, link: link, picture: picture, alt: alt });
  }
  if (items.length > maxTiles) {
    if (!issues.notices.tiles) {
      issues.notices.tiles = { tone: 'warning', text: 'Showing the first ' + maxTiles + ' offer tiles (' + rowCap + ' rows).' };
    }
    items = items.slice(0, maxTiles);
  }
  var cellPct = colsPerRow === 3 ? '33%' : '50%';
  var cellPx = colsPerRow === 3 ? 176 : 268;
  var gridRows = [];
  var textParts = [];
  for (var r = 0; r < items.length; r += colsPerRow) {
    var tds = [];
    for (var c = 0; c < colsPerRow; c++) {
      var item = items[r + c];
      if (!item) {
        tds.push(emailTag('td', {
          width: cellPct,
          valign: 'top',
          bgcolor: ctx.colors.card,
          class: 'email-stack',
          style: 'width:' + cellPct + ';padding:8px;background-color:' + ctx.colors.card + ';',
        }, '&nbsp;'));
        continue;
      }
      emailCheckMergeFields(item.brand, 'tiles', 'Offer tiles', ctx.merge, issues);
      emailCheckMergeFields(item.name, 'tiles', 'Offer tiles', ctx.merge, issues);
      emailCheckMergeFields(item.price, 'tiles', 'Offer tiles', ctx.merge, issues);
      emailCheckMergeFields(item.unit, 'tiles', 'Offer tiles', ctx.merge, issues);
      emailCheckMergeFields(item.dates, 'tiles', 'Offer tiles', ctx.merge, issues);
      var validLink = item.link ? emailValidateLink(item.link, item.name || item.link, 'tiles', 'Offer tiles', ctx, issues) : '';
      var cardParts = [];
      if (item.picture) {
        var picSrc = emailResolveImageSrc(item.picture, ctx);
        if (!picSrc) {
          issues.errors.push({ input: 'tiles', message: 'Offer tile ' + item.index + ' picture must use an https:// address.' });
        }
        if (!item.alt) {
          issues.errors.push({ input: 'tiles', message: 'Offer tile ' + item.index + ' picture needs alt text.' });
        }
        if (picSrc) {
          cardParts.push(emailTag('div', { style: 'margin:0 0 8px 0;' }, emailPictureHtml(picSrc, item.alt, cellPx, Math.round(cellPx * 0.7), preview, ctx.colors, ctx.fontStack)));
        }
      }
      var dBrand = emailRenderMerge(item.brand, preview, ctx.merge, ctx.mergeWrap);
      var dName = emailRenderMerge(item.name, preview, ctx.merge, ctx.mergeWrap);
      var dPrice = emailRenderMerge(item.price, preview, ctx.merge, ctx.mergeWrap);
      var dUnit = emailRenderMerge(item.unit, preview, ctx.merge, ctx.mergeWrap);
      var dDates = emailRenderMerge(item.dates, preview, ctx.merge, ctx.mergeWrap);
      var dLink = validLink ? emailRenderMerge(validLink, preview, ctx.merge, ctx.mergeWrap) : '';
      if (dBrand) {
        cardParts.push(emailTag('p', {
          style: 'margin:0 0 2px 0;font-family:' + ctx.fontStack + ';font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:' + ctx.colors.muted + ';',
        }, emailEsc(dBrand)));
      }
      if (dName) {
        cardParts.push(emailTag('p', {
          style: 'margin:0 0 6px 0;font-family:' + ctx.fontStack + ';font-size:15px;font-weight:700;line-height:1.3;color:' + ctx.colors.ink + ';',
        }, emailEsc(dName)));
      }
      if (dPrice) {
        cardParts.push(emailTag('p', {
          style: 'margin:0 0 2px 0;font-family:' + ctx.fontStack + ';font-size:18px;font-weight:700;color:' + ctx.colors.link + ';',
        }, emailEsc(dPrice)));
      }
      if (dUnit) {
        cardParts.push(emailTag('p', {
          style: 'margin:0 0 4px 0;font-family:' + ctx.fontStack + ';font-size:12px;color:' + ctx.colors.muted + ';',
        }, emailEsc(dUnit)));
      }
      if (dDates) {
        cardParts.push(emailTag('p', {
          style: 'margin:0 0 6px 0;font-family:' + ctx.fontStack + ';font-size:12px;color:' + ctx.colors.muted + ';',
        }, emailEsc(dDates)));
      }
      if (dLink) {
        cardParts.push(emailTag('p', { style: 'margin:0;' }, emailTag('a', {
          href: dLink,
          style: 'font-family:' + ctx.fontStack + ';font-size:13px;font-weight:700;color:' + ctx.colors.link + ';text-decoration:underline;',
          target: '_blank',
          rel: 'noopener noreferrer',
        }, 'View offer')));
      }
      var tileTable = emailTag('table', {
        role: 'presentation',
        width: '100%',
        cellpadding: '0',
        cellspacing: '0',
        border: '0',
        bgcolor: ctx.colors.panel,
        style: 'width:100%;border-collapse:collapse;background-color:' + ctx.colors.panel + ';border:1px solid ' + ctx.colors.edge + ';',
      }, emailTag('tr', null, emailTag('td', {
        style: 'padding:12px;background-color:' + ctx.colors.panel + ';',
      }, cardParts.join(''))));
      tds.push(emailTag('td', {
        width: cellPct,
        valign: 'top',
        bgcolor: ctx.colors.card,
        class: 'email-stack',
        style: 'width:' + cellPct + ';padding:8px;background-color:' + ctx.colors.card + ';',
      }, tileTable));
      var tLine = [dBrand, dName, dPrice, dUnit, dDates].filter(Boolean).join(' - ');
      if (dLink) tLine += '\n' + (dName || 'View offer') + ': ' + dLink;
      textParts.push(tLine);
    }
    gridRows.push(emailTag('tr', null, tds.join('')));
  }
  var gridHtml = emailTag('tr', null, emailTag('td', {
    bgcolor: ctx.colors.card,
    style: 'padding:8px 16px 16px 16px;background-color:' + ctx.colors.card + ';',
  }, emailTag('table', {
    role: 'presentation',
    width: '100%',
    cellpadding: '0',
    cellspacing: '0',
    border: '0',
    style: 'width:100%;border-collapse:collapse;',
  }, gridRows.join('\n'))));
  return { html: gridHtml, text: textParts.join('\n\n') };
}

function emailBuildDocument(values, opts) {
  opts = opts || {};
  var preview = !!opts.preview;
  var zipMode = !!opts.zip;
  var kind = EMAIL_SENDABLE_KINDS[values.kind] ? values.kind : 'newsletter';
  var tokens = opts.tokens || {};
  var palette = opts.palette || {};
  var merge = emailParseMergeFields(values.mergeFields);
  var mergeWrap = emailParseMergeWrap(tokens.mergeWrap);
  var linkDomains = emailParseDomains(tokens.linkDomains);
  var strictLinkDomains = tokens.linkDomainsStrict === true || String(tokens.linkDomainsStrict || '').toLowerCase() === 'true';
  var managed = !!opts.senderManaged;
  var organisation = managed && tokens.organisation ? tokens.organisation : (String(values.organisation || '').trim() || tokens.organisation || '');
  var address = managed && tokens.address ? tokens.address : (String(values.address || '').trim() || tokens.address || '');
  var unsubscribe = String(values.unsubscribe || '').trim();
  var face = emailSanitizeFontFace(tokens.fontFamily);
  var fontStack = (face ? '"' + face + '", ' : '') + '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
  var colors = {
    outer: palette.surfaceGround && palette.surfaceGround !== 'transparent' ? palette.surfaceGround : '#f3f4f6',
    card: palette.surfacePaper || '#ffffff',
    logoGround: palette.surfacePaper || '#ffffff',
    panel: palette.surfacePanel || '#f8fafc',
    ink: palette.surfaceInk || '#111827',
    muted: palette.surfaceMuted || '#4b5563',
    edge: palette.surfaceEdge || '#d1d5db',
    accent: palette.surfaceAccent || '#2563eb',
    onAccent: palette.surfaceOnAccent || '#ffffff',
    link: palette.surfaceAccentText || palette.surfaceAccent || '#2563eb',
  };
  var ctx = {
    kind: kind,
    textOnly: !!opts.textOnly,
    merge: merge,
    mergeWrap: mergeWrap,
    linkDomains: linkDomains,
    strictLinkDomains: strictLinkDomains,
    imageBase: tokens.imageBase || '',
    organisation: organisation,
    brandLogoUrl: opts.brandLogoUrl || '',
    brandLogoAlt: opts.brandLogoAlt || '',
    fontStack: fontStack,
    colors: colors,
    zipAssets: [],
  };
  var issues = { errors: [], notices: {} };

  var rawSubject = String(values.heading || '').trim();
  var rawPreheader = String(values.preheader || '').trim();
  emailCheckMergeFields(rawSubject, 'heading', 'Subject', merge, issues);
  emailCheckMergeFields(rawPreheader, 'preheader', 'Preheader', merge, issues);
  var dispSubject = emailRenderMerge(rawSubject || 'Newsletter', preview, merge, mergeWrap);
  var dispPreheader = emailRenderMerge(rawPreheader, preview, merge, mergeWrap);

  var headerRow = emailBuildHeader(values, ctx, issues, preview, zipMode);
  var bodyOut = emailRenderMarkdown(values.body, 'body', 'Message', ctx, issues, preview);
  var middleOut = kind === 'newsletter'
    ? emailBuildStories(values, ctx, issues, preview)
    : kind === 'offer'
      ? emailBuildTiles(values, ctx, issues, preview)
      : { html: '', text: '' };

  var ctaLabel = String(values.ctaLabel || '').trim();
  var ctaUrlRaw = String(values.ctaUrl || '').trim();
  var ctaRow = '';
  var ctaText = '';
  if (ctaLabel && ctaUrlRaw) {
    emailCheckMergeFields(ctaLabel, 'ctaLabel', 'Button label', merge, issues);
    var validCta = emailValidateLink(ctaUrlRaw, ctaLabel, 'ctaUrl', 'Button link', ctx, issues);
    var dCtaLabel = emailRenderMerge(ctaLabel, preview, merge, mergeWrap);
    var dCtaUrl = emailRenderMerge(validCta || ctaUrlRaw, preview, merge, mergeWrap);
    if (validCta) {
      var btn = emailTag('table', {
        role: 'presentation',
        cellpadding: '0',
        cellspacing: '0',
        border: '0',
        style: 'border-collapse:collapse;',
      }, emailTag('tr', null, emailTag('td', {
        bgcolor: colors.accent,
        style: 'background-color:' + colors.accent + ';border-radius:6px;',
      }, emailTag('a', {
        href: dCtaUrl,
        target: '_blank',
        rel: 'noopener noreferrer',
        style: 'display:inline-block;padding:12px 22px;font-family:' + fontStack + ';font-size:15px;font-weight:700;color:' + colors.onAccent + ';text-decoration:none;',
      }, emailEsc(dCtaLabel)))));
      ctaRow = emailTag('tr', null, emailTag('td', {
        bgcolor: colors.card,
        style: 'padding:8px 24px 24px 24px;background-color:' + colors.card + ';',
      }, btn));
      ctaText = dCtaLabel + ': ' + dCtaUrl;
    }
  }

  var legalRaw = String(values.legal || '').trim();
  var legalRow = '';
  var legalText = '';
  if (legalRaw) {
    emailCheckMergeFields(legalRaw, 'legal', 'Legal lines', merge, issues);
    var dLegal = emailRenderMerge(legalRaw, preview, merge, mergeWrap);
    legalRow = emailTag('tr', null, emailTag('td', {
      bgcolor: colors.panel,
      style: 'padding:14px 24px;background-color:' + colors.panel + ';border-top:1px solid ' + colors.edge + ';font-family:' + fontStack + ';font-size:12px;line-height:1.5;color:' + colors.muted + ';',
    }, emailEsc(dLegal).replace(/\n/g, emailTag('br'))));
    legalText = dLegal;
  }

  if (!organisation) {
    issues.errors.push({ input: 'organisation', message: 'Organisation is required before exporting. Fill Organisation or set email.organisation in the design system.' });
  }
  if (!address) {
    issues.errors.push({ input: 'address', message: 'Postal address is required before exporting. Fill Postal address or set email.address in the design system.' });
  }
  if (!unsubscribe) {
    issues.errors.push({ input: 'unsubscribe', message: 'Unsubscribe link is required before exporting. Fill Unsubscribe link with an https:// address, mailto: address or merge field.' });
  }
  emailCheckMergeFields(organisation, 'organisation', 'Organisation', merge, issues);
  emailCheckMergeFields(address, 'address', 'Postal address', merge, issues);
  var validUnsub = unsubscribe ? emailValidateLink(unsubscribe, 'Unsubscribe', 'unsubscribe', 'Unsubscribe link', ctx, issues) : '';
  var dispOrg = emailRenderMerge(organisation || '(Organisation)', preview, merge, mergeWrap);
  var dispAddr = emailRenderMerge(address || '(Postal address)', preview, merge, mergeWrap);
  var dispUnsub = validUnsub ? emailRenderMerge(validUnsub, preview, merge, mergeWrap) : '';

  var footerLines = emailTag('p', {
    style: 'margin:0 0 4px 0;font-family:' + fontStack + ';font-size:12px;font-weight:700;color:' + colors.ink + ';',
  }, emailEsc(dispOrg))
    + emailTag('p', {
      style: 'margin:0 0 8px 0;font-family:' + fontStack + ';font-size:12px;line-height:1.45;color:' + colors.muted + ';',
    }, emailEsc(dispAddr))
    + (dispUnsub ? emailTag('p', { style: 'margin:0;' }, emailTag('a', {
      href: dispUnsub,
      style: 'font-family:' + fontStack + ';font-size:12px;color:' + colors.link + ';text-decoration:underline;',
      target: '_blank',
      rel: 'noopener noreferrer',
    }, 'Unsubscribe')) : emailTag('p', {
      style: 'margin:0;font-family:' + fontStack + ';font-size:12px;color:' + colors.muted + ';',
    }, 'Unsubscribe'));

  var footerRow = emailTag('tr', null, emailTag('td', {
    bgcolor: colors.panel,
    style: 'padding:18px 24px;background-color:' + colors.panel + ';border-top:1px solid ' + colors.edge + ';',
  }, footerLines));

  var preheaderHtml = dispPreheader ? emailTag('div', {
    style: 'display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:' + colors.outer + ';',
  }, emailEsc(dispPreheader)) : '';

  var titleRow = emailTag('tr', null, emailTag('td', {
    bgcolor: colors.card,
    style: 'padding:24px 24px 12px 24px;background-color:' + colors.card + ';',
  }, emailTag('h1', {
    style: 'margin:0;font-family:' + fontStack + ';font-size:26px;line-height:1.25;font-weight:700;color:' + colors.ink + ';',
  }, emailEsc(dispSubject))));

  var bodyRow = bodyOut.html ? emailTag('tr', null, emailTag('td', {
    bgcolor: colors.card,
    style: 'padding:4px 24px 16px 24px;background-color:' + colors.card + ';',
  }, bodyOut.html)) : '';

  var innerTable = emailTag('table', {
    role: 'presentation',
    width: '600',
    cellpadding: '0',
    cellspacing: '0',
    border: '0',
    bgcolor: colors.card,
    class: 'email-container',
    style: 'width:100%;max-width:600px;margin:0 auto;border-collapse:collapse;background-color:' + colors.card + ';border:1px solid ' + colors.edge + ';',
  }, emailTag('tbody', null, [headerRow, titleRow, bodyRow, middleOut.html, ctaRow, legalRow, footerRow].filter(Boolean).join('\n')));

  var outerTable = emailTag('table', {
    role: 'presentation',
    width: '100%',
    cellpadding: '0',
    cellspacing: '0',
    border: '0',
    bgcolor: colors.outer,
    style: 'width:100%;border-collapse:collapse;background-color:' + colors.outer + ';',
  }, emailTag('tbody', null, emailTag('tr', null, emailTag('td', {
    align: 'center',
    bgcolor: colors.outer,
    style: 'padding:24px 12px;background-color:' + colors.outer + ';',
  }, innerTable))));

  var styleBlock = emailTag('style', null,
    '@media only screen and (max-width:620px){.email-container{width:100%!important;max-width:100%!important;}.email-stack{display:block!important;width:100%!important;box-sizing:border-box!important;}}'
    + '@media (prefers-color-scheme:dark){body{background-color:#111827!important;color:#f9fafb!important;}}'
  );

  var headHtml = emailTag('head', null, [
    emailTag('meta', { charset: 'utf-8' }),
    emailTag('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }),
    emailTag('meta', { name: 'color-scheme', content: 'light dark' }),
    emailTag('meta', { name: 'supported-color-schemes', content: 'light dark' }),
    emailTag('title', null, emailEsc(dispSubject)),
    styleBlock,
  ].join('\n'));

  var bodyTag = emailTag('body', {
    bgcolor: colors.outer,
    style: 'margin:0;padding:0;background-color:' + colors.outer + ';color:' + colors.ink + ';font-family:' + fontStack + ';',
  }, preheaderHtml + outerTable);

  var fullHtml = '<!DOCTYPE html>\n' + emailTag('html', { lang: 'en' }, '\n' + headHtml + '\n' + bodyTag + '\n') + '\n';
  var previewHtml = preheaderHtml + outerTable;

  var textSections = [dispSubject];
  if (dispPreheader) textSections.push(dispPreheader);
  if (bodyOut.text) textSections.push(bodyOut.text);
  if (middleOut.text) textSections.push(middleOut.text);
  if (ctaText) textSections.push(ctaText);
  if (legalText) textSections.push(legalText);
  textSections.push('---\n' + dispOrg + '\n' + dispAddr + (dispUnsub ? '\nUnsubscribe: ' + dispUnsub : ''));
  var plainText = textSections.join('\n\n') + '\n';

  return {
    html: fullHtml,
    previewHtml: previewHtml,
    text: plainText,
    errors: issues.errors,
    notices: issues.notices,
    zipAssets: ctx.zipAssets,
  };
}

var EMAIL_CRC32 = (function () {
  var table = new Uint32Array(256);
  for (var i = 0; i < 256; i++) {
    var c = i;
    for (var j = 0; j < 8; j++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function emailCrc32(bytes) {
  var c = 0xffffffff;
  for (var i = 0; i < bytes.length; i++) c = EMAIL_CRC32[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function emailZipStore(files) {
  var locals = [];
  var centrals = [];
  var offset = 0;
  for (var i = 0; i < files.length; i++) {
    var nameBytes = emailUtf8(files[i].name);
    var data = files[i].bytes instanceof Uint8Array ? files[i].bytes : new Uint8Array(files[i].bytes);
    var crc = emailCrc32(data);
    var local = new Uint8Array(30 + nameBytes.length);
    var lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x0021, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    locals.push(local, data);

    var central = new Uint8Array(46 + nameBytes.length);
    var cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x0021, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);
    offset += local.length + data.length;
  }
  var cdSize = 0;
  for (var k = 0; k < centrals.length; k++) cdSize += centrals[k].length;
  var eocd = new Uint8Array(22);
  var ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  var total = offset + cdSize + eocd.length;
  var out = new Uint8Array(total);
  var pos = 0;
  for (var a = 0; a < locals.length; a++) { out.set(locals[a], pos); pos += locals[a].length; }
  for (var b = 0; b < centrals.length; b++) { out.set(centrals[b], pos); pos += centrals[b].length; }
  out.set(eocd, pos);
  return out;
}
// === /lolly:shared email-safe ===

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
