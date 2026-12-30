/**
 * Doc Studio - hooks.
 *
 * The document is authored on the canvas with a TipTap (ProseMirror) editor and stored
 * as portable ProseMirror JSON in the `content` input. This hook is the ENGINE render
 * path: it parses that JSON and walks the node tree into fixed-size page boxes so the
 * export bridge emits one true PDF page per [data-pdf-page] box (and CLI / OG previews
 * render the same document headlessly). Pagination is heuristic - hooks run before the
 * DOM exists and can't measure - so each top-level block's height is estimated from its
 * content and blocks flow down a single column, opening a new page when it fills. A block
 * is atomic (never split across a page). No client JS ships in the canvas.
 *
 * The editor and this renderer share the same `.doc-*` CSS (styles below via docStyle +
 * the template), so the on-screen editor and the exported pages look the same.
 */

// ── primitives ─────────────────────────────────────────────────────────────────
function toInputs(model) { var o = {}; model.forEach(function (i) { o[i.id] = i.value; }); return o; }
function num(v, d) { var x = Number(v); return isFinite(x) ? x : d; }
// === lolly:shared clamp - generated from community/_shared/math.js; edit there and run npm run sync:shared ===
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
// === /lolly:shared clamp ===
function str(v) { return (typeof v === 'string') ? v : (v == null ? '' : String(v)); }
function r2(x) { return Math.round(x * 100) / 100; }
// === lolly:shared esc - generated from community/_shared/text.js; edit there and run npm run sync:shared ===
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
// === /lolly:shared esc ===

// Colour / font-family reaching a style="" attribute - only validated shapes pass.
var COLOUR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$|^(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)$/;
function safeColor(v) { var s = str(v).trim(); return COLOUR_RE.test(s) ? s : ''; }
function safeFont(v) {
  // Resolve to the ACTIVE brand's font via the injected brand vars (brand-vars sets
  // --font-brand / --font-mono on the canvas root), so this works under any brand and
  // falls back to system fonts where a brand sets none. Accept 'suse' for back-compat
  // with values the editor stored before this tool became brand-agnostic.
  var s = str(v);
  if (/mono/i.test(s)) return "var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace)";
  if (/suse|brand|sans/i.test(s)) return "var(--font-brand, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif)";
  return '';
}
// A link href reaching an <a href> - only safe schemes (no javascript:/data:).
function safeUrl(v) { var s = str(v).trim(); return /^(https?:\/\/|mailto:|\/|#)/i.test(s) ? esc(s) : ''; }
// A link href for MARKDOWN output: same scheme guard, NOT HTML-escaped, and
// angle-bracketed when it contains spaces or parens so the `[](url)` still parses.
function mdUrl(v) {
  var s = str(v).trim();
  if (!/^(https?:\/\/|mailto:|\/|#)/i.test(s)) return '';
  return /[()\s]/.test(s) ? '<' + s.replace(/>/g, '%3E') + '>' : s;
}

// A built-in starter document, shown when `content` is empty (fresh tool / gallery / OG).
var STARTER = {
  type: 'doc', content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Your document title' }] },
    { type: 'paragraph', content: [
      { type: 'text', text: 'Welcome to ' },
      { type: 'text', marks: [{ type: 'bold' }], text: 'Doc Studio' },
      { type: 'text', text: ' - a real word processor. Select and delete across anything, and insert tables, lists and images inline.' },
    ] },
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Write the way you think' }] },
    { type: 'bulletList', content: [
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Paste rich text - bold, italics, lists and tables keep their shape' }] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Insert a Lolly render (a QR code, a chart, a map) inline' }] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Headings 1 to 4, the brand text or mono face, export to PDF' }] }] },
    ] },
  ],
};

function parseDoc(v) {
  var d = null;
  if (v && typeof v === 'object') d = v;
  else if (typeof v === 'string' && v.trim()) { try { d = JSON.parse(v); } catch (e) { d = null; } }
  if (!d || d.type !== 'doc' || !Array.isArray(d.content) || !d.content.length) d = STARTER;
  return d;
}

// ── Markdown → ProseMirror JSON (the `markdown` input for CLI / MCP / agents) ──
function isSafeLinkUrl(v) { return /^(https?:\/\/|mailto:|\/|#)/i.test(str(v).trim()); }
function isSafeImgUrl(v) { return /^(https?:\/\/|\/|blob:|data:image\/[a-z0-9.+-]+[;,])/i.test(str(v).trim()); }
function isDarkHex(hex) {
  var s = str(hex).trim().replace('#', '');
  if (!/^[0-9a-f]{3}([0-9a-f]{3})?([0-9a-f]{2})?$/i.test(s)) return false;
  var h = s.length === 3 ? s.replace(/(.)/g, '$1$1') : s.slice(0, 6);
  function lin(i) { var v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  return 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4) < 0.5;
}
function pushTextNode(out, text, marks) {
  if (!text) return;
  var prev = out.length ? out[out.length - 1] : null;
  var mList = marks && marks.length ? marks : null;
  if (prev && prev.type === 'text' && !prev.marks && !mList) { prev.text += text; return; }
  var node = { type: 'text', text: text };
  if (mList) node.marks = mList.slice();
  out.push(node);
}
function addMarkToNodes(nodes, mark) {
  var out = [];
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i];
    if (n.type !== 'text') { out.push(n); continue; }
    var marks = Array.isArray(n.marks) ? n.marks.slice() : [];
    marks.push(mark);
    out.push({ type: 'text', text: n.text, marks: marks });
  }
  return out;
}
function parseInlineMd(raw, depth) {
  var s = str(raw);
  var out = [];
  var d = depth || 0;
  if (d > 16) { pushTextNode(out, s, null); return out; }
  var i = 0, len = s.length, buf = '';
  function flush() { if (buf) { pushTextNode(out, buf, null); buf = ''; } }
  while (i < len) {
    var ch = s.charAt(i);
    if (ch === '\\' && i + 1 < len && /[\\`*_[\]{}()#+\-.!~|<>]/.test(s.charAt(i + 1))) {
      buf += s.charAt(i + 1); i += 2; continue;
    }
    if (ch === '\n') {
      flush(); out.push({ type: 'hardBreak' }); i++; continue;
    }
    if (ch === '`') {
      var ticks = 1;
      while (i + ticks < len && s.charAt(i + ticks) === '`') ticks++;
      var closeRe = repeatStr('`', ticks);
      var closeIdx = s.indexOf(closeRe, i + ticks);
      while (closeIdx !== -1 && (s.charAt(closeIdx - 1) === '`' || s.charAt(closeIdx + ticks) === '`')) {
        closeIdx = s.indexOf(closeRe, closeIdx + 1);
      }
      if (closeIdx !== -1) {
        var code = s.slice(i + ticks, closeIdx);
        if (code.length >= 2 && code.charAt(0) === ' ' && code.charAt(code.length - 1) === ' ' && /[^ ]/.test(code)) {
          code = code.slice(1, -1);
        }
        flush();
        pushTextNode(out, code, [{ type: 'code' }]);
        i = closeIdx + ticks;
        continue;
      }
      buf += closeRe; i += ticks; continue;
    }
    if (ch === '[' || (ch === '!' && s.charAt(i + 1) === '[')) {
      var isImg = ch === '!';
      var startBracket = isImg ? i + 1 : i;
      var rb = s.indexOf(']', startBracket + 1);
      if (rb !== -1 && s.charAt(rb + 1) === '(') {
        var destStart = rb + 2, destEnd = -1, href = '';
        if (s.charAt(destStart) === '<') {
          var gt = s.indexOf('>', destStart + 1);
          if (gt !== -1 && s.charAt(gt + 1) === ')') { href = s.slice(destStart + 1, gt); destEnd = gt + 2; }
        } else {
          var paren = 0, p = destStart;
          while (p < len) {
            var pc = s.charAt(p);
            if (pc === '(') paren++;
            else if (pc === ')') { if (paren === 0) { destEnd = p + 1; break; } paren--; }
            p++;
          }
          if (destEnd !== -1) href = s.slice(destStart, destEnd - 1).trim().replace(/\s+"[^"]*"$/, '');
        }
        if (destEnd !== -1) {
          var label = s.slice(startBracket + 1, rb);
          flush();
          if (isImg) {
            pushTextNode(out, label, null);
          } else if (isSafeLinkUrl(href)) {
            var inner = addMarkToNodes(parseInlineMd(label, d + 1), { type: 'link', attrs: { href: href.trim() } });
            for (var li = 0; li < inner.length; li++) out.push(inner[li]);
          } else {
            var plain = parseInlineMd(label, d + 1);
            for (var pi = 0; pi < plain.length; pi++) out.push(plain[pi]);
          }
          i = destEnd;
          continue;
        }
      }
    }
    if (s.slice(i, i + 3) === '***' || s.slice(i, i + 3) === '___') {
      var delim3 = s.slice(i, i + 3);
      var end3 = s.indexOf(delim3, i + 3);
      if (end3 > i + 3 && (delim3 === '***' || (!/\w/.test(s.charAt(i - 1)) && !/\w/.test(s.charAt(end3 + 3))))) {
        flush();
        var nodes3 = addMarkToNodes(addMarkToNodes(parseInlineMd(s.slice(i + 3, end3), d + 1), { type: 'bold' }), { type: 'italic' });
        for (var k3 = 0; k3 < nodes3.length; k3++) out.push(nodes3[k3]);
        i = end3 + 3; continue;
      }
    }
    if (s.slice(i, i + 2) === '**' || s.slice(i, i + 2) === '__' || s.slice(i, i + 2) === '~~') {
      var delim2 = s.slice(i, i + 2);
      var end2 = s.indexOf(delim2, i + 2);
      if (end2 > i + 2 && (delim2 !== '__' || (!/\w/.test(s.charAt(i - 1)) && !/\w/.test(s.charAt(end2 + 2))))) {
        flush();
        var mk2 = delim2 === '~~' ? 'strike' : 'bold';
        var nodes2 = addMarkToNodes(parseInlineMd(s.slice(i + 2, end2), d + 1), { type: mk2 });
        for (var k2 = 0; k2 < nodes2.length; k2++) out.push(nodes2[k2]);
        i = end2 + 2; continue;
      }
    }
    if (ch === '*' || ch === '_') {
      var prevCh = i > 0 ? s.charAt(i - 1) : '';
      var nextCh = i + 1 < len ? s.charAt(i + 1) : '';
      if (nextCh && nextCh !== ' ' && (ch === '*' || !/\w/.test(prevCh))) {
        var end1 = s.indexOf(ch, i + 1);
        while (end1 !== -1 && (s.charAt(end1 - 1) === ' ' || s.charAt(end1 - 1) === '\\' || (ch === '_' && /\w/.test(s.charAt(end1 + 1))))) {
          end1 = s.indexOf(ch, end1 + 1);
        }
        if (end1 > i + 1) {
          flush();
          var nodes1 = addMarkToNodes(parseInlineMd(s.slice(i + 1, end1), d + 1), { type: 'italic' });
          for (var k1 = 0; k1 < nodes1.length; k1++) out.push(nodes1[k1]);
          i = end1 + 1; continue;
        }
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}
function splitTableCells(line) {
  var t = str(line).trim();
  if (t.charAt(0) === '|') t = t.slice(1);
  if (t.length && t.charAt(t.length - 1) === '|' && t.charAt(t.length - 2) !== '\\') t = t.slice(0, -1);
  var cells = [], cur = '';
  for (var i = 0; i < t.length; i++) {
    if (t.charAt(i) === '\\' && t.charAt(i + 1) === '|') { cur += '|'; i++; }
    else if (t.charAt(i) === '|') { cells.push(cur.trim()); cur = ''; }
    else cur += t.charAt(i);
  }
  cells.push(cur.trim());
  return cells;
}
function isTableSep(line) {
  var t = str(line).trim();
  return /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/.test(t) || /^\|\s*:?-{3,}:?\s*\|$/.test(t);
}
function isRuleLine(line) {
  return /^\s*(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/.test(str(line));
}
var LIST_ITEM_RE = /^([ \t]*)([-*+]|\d+[.)])\s+(.*)$/;
function listIndent(ws) { return str(ws).replace(/\t/g, '  ').length; }
function parseListBlock(lines, start, baseIndent, ordered) {
  var items = [];
  var i = start;
  while (i < lines.length) {
    var m = LIST_ITEM_RE.exec(lines[i]);
    if (!m) break;
    var ind = listIndent(m[1]);
    var isOrd = /\d/.test(m[2]);
    if (ind < baseIndent || (ind === baseIndent && isOrd !== ordered)) break;
    if (ind > baseIndent) {
      if (!items.length) break;
      var sub = parseListBlock(lines, i, ind, isOrd);
      items[items.length - 1].content.push(sub.node);
      i = sub.next;
      continue;
    }
    var itemText = m[3];
    i++;
    while (i < lines.length && lines[i].trim() !== '' && !LIST_ITEM_RE.test(lines[i]) && !/^ {0,3}(?:#{1,6}\s|```|~~~|>\s?)/.test(lines[i]) && !isRuleLine(lines[i])) {
      var contInd = listIndent((/^[ \t]*/.exec(lines[i]) || [''])[0]);
      if (contInd <= baseIndent) break;
      itemText += ' ' + lines[i].trim();
      i++;
    }
    var content = [{ type: 'paragraph', content: parseInlineMd(itemText) }];
    if (i < lines.length) {
      var nm = LIST_ITEM_RE.exec(lines[i]);
      if (nm && listIndent(nm[1]) > baseIndent) {
        var nested = parseListBlock(lines, i, listIndent(nm[1]), /\d/.test(nm[2]));
        content.push(nested.node);
        i = nested.next;
      }
    }
    items.push({ type: 'listItem', content: content });
  }
  return { node: { type: ordered ? 'orderedList' : 'bulletList', content: items }, next: i };
}
function parseBlocksMd(lines) {
  var blocks = [];
  var i = 0;
  while (i < lines.length) {
    var line = lines[i];
    if (!line.trim()) { i++; continue; }
    var fence = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      var fChar = fence[1].charAt(0), fLen = fence[1].length;
      var codeLines = [];
      i++;
      while (i < lines.length) {
        var cl = lines[i];
        var closeMatch = new RegExp('^ {0,3}' + fChar + '{' + fLen + ',}\\s*$');
        if (closeMatch.test(cl)) { i++; break; }
        codeLines.push(cl);
        i++;
      }
      blocks.push({ type: 'codeBlock', content: [{ type: 'text', text: codeLines.join('\n') }] });
      continue;
    }
    var heading = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+\s*)?$/.exec(line);
    if (heading) {
      blocks.push({ type: 'heading', attrs: { level: clamp(heading[1].length, 1, 4) }, content: parseInlineMd(heading[2]) });
      i++; continue;
    }
    if (isRuleLine(line)) {
      blocks.push({ type: 'horizontalRule' });
      i++; continue;
    }
    if (line.indexOf('|') !== -1 && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      var headCells = splitTableCells(line);
      var rows = [{
        type: 'tableRow',
        content: headCells.map(function (c) { return { type: 'tableHeader', content: [{ type: 'paragraph', content: parseInlineMd(c) }] }; }),
      }];
      i += 2;
      while (i < lines.length && lines[i].trim() !== '' && lines[i].indexOf('|') !== -1) {
        var rowCells = splitTableCells(lines[i]);
        rows.push({
          type: 'tableRow',
          content: rowCells.map(function (c) { return { type: 'tableCell', content: [{ type: 'paragraph', content: parseInlineMd(c) }] }; }),
        });
        i++;
      }
      blocks.push({ type: 'table', attrs: { border: 'rows', pad: 'normal' }, content: rows });
      continue;
    }
    if (/^ {0,3}>\s?/.test(line)) {
      var qLines = [];
      while (i < lines.length && /^ {0,3}>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^ {0,3}>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', content: parseBlocksMd(qLines) });
      continue;
    }
    var imgMatch = /^\s*!\[([^\]]*)\]\((.+)\)\s*$/.exec(line);
    if (imgMatch) {
      var imgRaw = imgMatch[2].trim().replace(/\s+"[^"]*"$/, '');
      var imgBracketed = imgRaw.charAt(0) === '<' && imgRaw.charAt(imgRaw.length - 1) === '>';
      var imgSrc = imgBracketed ? imgRaw.slice(1, -1) : imgRaw;
      if (imgBracketed || imgSrc.indexOf(' ') === -1) {
        if (isSafeImgUrl(imgSrc)) {
          blocks.push({ type: 'image', attrs: { src: imgSrc, alt: imgMatch[1] } });
        }
        i++; continue;
      }
    }
    var lm = LIST_ITEM_RE.exec(line);
    if (lm) {
      var lst = parseListBlock(lines, i, listIndent(lm[1]), /\d/.test(lm[2]));
      blocks.push(lst.node);
      i = lst.next;
      continue;
    }
    var para = [];
    while (i < lines.length && lines[i].trim() !== '') {
      var cur = lines[i];
      if (para.length > 0 && (
        /^ {0,3}(?:`{3,}|~{3,})/.test(cur) ||
        /^ {0,3}#{1,6}\s+/.test(cur) ||
        /^ {0,3}>\s?/.test(cur) ||
        isRuleLine(cur) ||
        /^\s*!\[[^\]]*\]\([^)\s]+(?:\s+"[^"]*")?\)\s*$/.test(cur) ||
        LIST_ITEM_RE.test(cur) ||
        (cur.indexOf('|') !== -1 && i + 1 < lines.length && isTableSep(lines[i + 1]))
      )) break;
      para.push(cur);
      i++;
    }
    var joined = '';
    for (var pj = 0; pj < para.length; pj++) {
      var pl = para[pj];
      var hasBreak = /  $/.test(pl) && pj < para.length - 1;
      joined += pl.replace(/\s+$/, '') + (hasBreak ? '\n' : (pj < para.length - 1 ? ' ' : ''));
    }
    blocks.push({ type: 'paragraph', content: parseInlineMd(joined) });
  }
  return blocks;
}
function mdToDoc(raw) {
  var blocks = parseBlocksMd(str(raw).replace(/\r\n?/g, '\n').split('\n'));
  return blocks.length ? { type: 'doc', content: blocks } : STARTER;
}
function plainText(nodes) {
  var s = '';
  if (Array.isArray(nodes)) {
    for (var i = 0; i < nodes.length; i++) if (nodes[i] && nodes[i].type === 'text') s += str(nodes[i].text);
  }
  return s.trim();
}
function firstHeadingText(doc) {
  var content = doc && Array.isArray(doc.content) ? doc.content : [];
  for (var i = 0; i < content.length; i++) {
    var b = content[i];
    if (b && b.type === 'heading' && clamp(Math.round(num(b.attrs && b.attrs.level, 2)), 1, 4) === 1) {
      return plainText(b.content).slice(0, 120);
    }
  }
  return '';
}

// ── inline (text + marks) → HTML ─────────────────────────────────────────────
function inline(nodes) {
  if (!Array.isArray(nodes)) return '';
  var out = '';
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i] || {};
    if (n.type === 'hardBreak') { out += '<br>'; continue; }
    if (n.type !== 'text') continue;
    var piece = esc(n.text);
    var marks = Array.isArray(n.marks) ? n.marks : [];
    var styles = [];
    for (var m = 0; m < marks.length; m++) {
      var mk = marks[m] || {};
      var a = mk.attrs || {};
      if (mk.type === 'textStyle') {
        var c = safeColor(a.color); if (c) styles.push('color:' + c);
        var f = safeFont(a.fontFamily); if (f) styles.push('font-family:' + f);
      }
    }
    if (styles.length) piece = '<span style="' + styles.join(';') + '">' + piece + '</span>';
    for (var k = marks.length - 1; k >= 0; k--) {
      switch (marks[k].type) {
        case 'bold': case 'strong': piece = '<strong>' + piece + '</strong>'; break;
        case 'italic': case 'em': piece = '<em>' + piece + '</em>'; break;
        case 'underline': piece = '<u>' + piece + '</u>'; break;
        case 'strike': piece = '<s>' + piece + '</s>'; break;
        case 'code': piece = '<code class="doc-code">' + piece + '</code>'; break;
        case 'link': { var href = safeUrl((marks[k].attrs || {}).href); if (href) piece = '<a href="' + href + '">' + piece + '</a>'; break; }
      }
    }
    out += piece;
  }
  return out;
}

// Per-block inline style: alignment + line-height + letter-spacing (the two
// typographic block attrs the Doc Studio editor sets). Every value is range-checked
// before it reaches a style="" attribute - only validated shapes pass.
function blockStyle(attrs) {
  var a = attrs || {};
  var s = '';
  var al = a.textAlign;
  if (al === 'center' || al === 'right' || al === 'justify') s += 'text-align:' + al + ';';
  var lh = num(a.lineHeight, 0);
  if (lh >= 0.5 && lh <= 4) s += 'line-height:' + lh + ';';
  var ls = str(a.letterSpacing);
  if (/^-?(?:\d+(?:\.\d+)?|\.\d+)em$/.test(ls) && parseFloat(ls) >= -0.5 && parseFloat(ls) <= 2) s += 'letter-spacing:' + ls + ';';
  return s;
}

// ── block node → HTML ────────────────────────────────────────────────────────
var TABLE_BORDER = { grid: 1, rows: 1, none: 1 };
var TABLE_PAD = { tight: 1, normal: 1, roomy: 1 };
function tableHtml(node) {
  var attrs = node.attrs || {};
  var border = TABLE_BORDER[str(attrs.border)] ? str(attrs.border) : 'grid';
  var pad = TABLE_PAD[str(attrs.pad)] ? str(attrs.pad) : 'normal';
  var rows = Array.isArray(node.content) ? node.content : [];
  var cols = 0;
  for (var r = 0; r < rows.length; r++) cols = Math.max(cols, (rows[r].content || []).length);
  cols = Math.max(1, cols);
  var cells = '';
  for (var ri = 0; ri < rows.length; ri++) {
    var cs = rows[ri].content || [];
    for (var ci = 0; ci < cols; ci++) {
      var cell = cs[ci] || { type: 'tableCell', content: [] };
      var head = cell.type === 'tableHeader';
      var bg = safeColor((cell.attrs || {}).backgroundColor);   // per-cell fill (multi-select)
      var body = '';
      var kids = cell.content || [];
      for (var p = 0; p < kids.length; p++) body += inline(kids[p].content || []);
      cells += '<div class="doc-cell' + (head ? ' doc-cell-head' : '') + '"' +
        (bg ? ' style="background:' + bg + '"' : '') + '>' + (body || '&nbsp;') + '</div>';
    }
  }
  return '<div class="doc-table doc-tb-' + border + ' doc-pad-' + pad +
    '" style="grid-template-columns:repeat(' + cols + ',1fr)">' + cells + '</div>';
}

function listHtml(node, ordered) {
  var items = Array.isArray(node.content) ? node.content : [];
  var out = '';
  for (var i = 0; i < items.length; i++) {
    var kids = items[i].content || [];
    var inner = '';
    for (var k = 0; k < kids.length; k++) {
      var kn = kids[k];
      if (kn.type === 'bulletList') inner += listHtml(kn, false);
      else if (kn.type === 'orderedList') inner += listHtml(kn, true);
      else inner += '<div class="doc-li-p">' + inline(kn.content || []) + '</div>';
    }
    out += '<li>' + inner + '</li>';
  }
  return ordered ? '<ol class="doc-ol">' + out + '</ol>' : '<ul class="doc-ul">' + out + '</ul>';
}

function blockHtml(node) {
  if (!node || !node.type) return '';
  switch (node.type) {
    case 'heading': {
      var lvl = clamp(Math.round(num(node.attrs && node.attrs.level, 2)), 1, 4);
      return '<h' + lvl + ' class="doc-h doc-h' + lvl + '" style="' + blockStyle(node.attrs) + '">' + inline(node.content || []) + '</h' + lvl + '>';
    }
    case 'paragraph':
      return '<p class="doc-p" style="' + blockStyle(node.attrs) + '">' + (inline(node.content || []) || '<br>') + '</p>';
    case 'bulletList': return listHtml(node, false);
    case 'orderedList': return listHtml(node, true);
    case 'blockquote': {
      var inner = '';
      var kids = node.content || [];
      for (var i = 0; i < kids.length; i++) inner += blockHtml(kids[i]);
      return '<blockquote class="doc-quote">' + inner + '</blockquote>';
    }
    case 'codeBlock': {
      // Join ALL text nodes - a multi-line block can be more than one node.
      var code = '', cc = node.content || [];
      for (var ci = 0; ci < cc.length; ci++) code += (cc[ci] && cc[ci].text) || '';
      return '<pre class="doc-pre"><code>' + esc(code) + '</code></pre>';
    }
    case 'horizontalRule': return '<hr class="doc-hr">';
    case 'table': return tableHtml(node);
    case 'image': {
      var a = node.attrs || {};
      var src = str(a.src);
      if (!src) return '';
      // width is a percentage of the text column (set by the editor's resize handle);
      // apply it to the img so the exported image matches the on-canvas size exactly.
      var wm = str(a.width).match(/^(\d+(?:\.\d+)?)%$/);
      var wstyle = wm ? ' style="width:' + wm[1] + '%"' : '';
      return '<figure class="doc-fig"><img src="' + esc(src) + '" alt="' + esc(a.alt) + '"' + wstyle + '></figure>';
    }
    default: return '';
  }
}

// ── ProseMirror JSON → Markdown (the `md` export format) ─────────────────────
function repeatStr(s, n) { var o = ''; for (var i = 0; i < n; i++) o += s; return o; }
function mdInline(nodes) {
  if (!Array.isArray(nodes)) return '';
  var out = '';
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i] || {};
    if (n.type === 'hardBreak') { out += '  \n'; continue; }
    if (n.type !== 'text') continue;
    var t = String(n.text || '');
    var marks = Array.isArray(n.marks) ? n.marks : [];
    var bold = false, ital = false, strike = false, code = false, href = '';
    for (var m = 0; m < marks.length; m++) {
      var mt = marks[m].type;
      if (mt === 'bold' || mt === 'strong') bold = true;
      else if (mt === 'italic' || mt === 'em') ital = true;
      else if (mt === 'strike') strike = true;
      else if (mt === 'code') code = true;
      else if (mt === 'link') href = str((marks[m].attrs || {}).href);
    }
    if (code) t = '`' + t + '`';        // inline code holds no other markup
    else {
      if (strike) t = '~~' + t + '~~';
      if (bold) t = '**' + t + '**';
      if (ital) t = '*' + t + '*';
    }
    if (href) { var u = mdUrl(href); if (u) t = '[' + t.replace(/([[\]])/g, '\\$1') + '](' + u + ')'; }
    out += t;
  }
  return out;
}
function listMd(node, ordered, depth) {
  var items = Array.isArray(node.content) ? node.content : [];
  var indent = repeatStr('  ', depth);
  var out = '';
  for (var i = 0; i < items.length; i++) {
    var kids = items[i].content || [];
    var marker = ordered ? (i + 1) + '. ' : '- ';
    var lead = '', rest = '';
    for (var k = 0; k < kids.length; k++) {
      var kn = kids[k];
      if (kn.type === 'bulletList') rest += listMd(kn, false, depth + 1);
      else if (kn.type === 'orderedList') rest += listMd(kn, true, depth + 1);
      else if (kn.type === 'paragraph') { if (!lead) lead = mdInline(kn.content || []); }
    }
    out += indent + marker + lead + '\n' + rest;
  }
  return out + (depth === 0 ? '\n' : '');
}
function tableMd(node) {
  var rows = Array.isArray(node.content) ? node.content : [];
  if (!rows.length) return '';
  var grid = [], cols = 0, r, c;
  for (r = 0; r < rows.length; r++) {
    var cells = rows[r].content || []; cols = Math.max(cols, cells.length);
    var row = [];
    for (c = 0; c < cells.length; c++) {
      var cell = cells[c] || {}, txt = '', ck = cell.content || [];
      for (var p = 0; p < ck.length; p++) txt += mdInline(ck[p].content || []);
      row.push(txt.replace(/\|/g, '\\|').replace(/\n/g, ' '));
    }
    grid.push(row);
  }
  var out = '';
  for (r = 0; r < grid.length; r++) {
    while (grid[r].length < cols) grid[r].push('');
    out += '| ' + grid[r].join(' | ') + ' |\n';
    if (r === 0) { var sep = []; for (c = 0; c < cols; c++) sep.push('---'); out += '| ' + sep.join(' | ') + ' |\n'; }
  }
  return out + '\n';
}
function blockMd(node) {
  if (!node || !node.type) return '';
  switch (node.type) {
    case 'heading': { var lvl = clamp(Math.round(num(node.attrs && node.attrs.level, 2)), 1, 6); return repeatStr('#', lvl) + ' ' + mdInline(node.content || []) + '\n\n'; }
    case 'paragraph': { var t = mdInline(node.content || []); return t ? t + '\n\n' : ''; }
    case 'bulletList': return listMd(node, false, 0);
    case 'orderedList': return listMd(node, true, 0);
    case 'blockquote': {
      var inner = '', kids = node.content || [];
      for (var i = 0; i < kids.length; i++) inner += blockMd(kids[i]);
      return inner.replace(/\n+$/, '').split('\n').map(function (l) { return l ? '> ' + l : '>'; }).join('\n') + '\n\n';
    }
    case 'codeBlock': {
      var code = '', cc = node.content || [];
      for (var ci = 0; ci < cc.length; ci++) code += (cc[ci] && cc[ci].text) || '';
      // Fence longer than the longest backtick run in the body (so an inner ``` line
      // doesn't close it early on re-import). CommonMark rule.
      var longest = 0, run = 0;
      for (var q = 0; q < code.length; q++) { if (code.charAt(q) === '`') { if (++run > longest) longest = run; } else run = 0; }
      var f = repeatStr('`', Math.max(3, longest + 1));
      return f + '\n' + code + '\n' + f + '\n\n';
    }
    case 'horizontalRule': return '---\n\n';
    case 'table': return tableMd(node);
    case 'image': { var a = node.attrs || {}; return a.src ? '![' + str(a.alt) + '](' + str(a.src) + ')\n\n' : ''; }
    default: return '';   // pageBreak etc. have no markdown form
  }
}
function docToMarkdown(doc) {
  var content = (doc && Array.isArray(doc.content)) ? doc.content : [];
  var out = '';
  for (var i = 0; i < content.length; i++) out += blockMd(content[i]);
  // Collapse 3+ newlines between blocks - but NOT inside fenced code (verbatim
  // whitespace). Mask fenced regions (open fence → same-length close) first.
  var fences = [];
  out = out.replace(/(`{3,})[^]*?\1/g, function (m) { fences.push(m); return '\x00F' + (fences.length - 1) + '\x00'; });
  out = out.replace(/\n{3,}/g, '\n\n');
  out = out.replace(/\x00F(\d+)\x00/g, function (_m, n) { return fences[+n]; });
  return out.replace(/\s+$/, '') + '\n';
}

// ── height estimate (px) for pagination ──────────────────────────────────────
function textLen(nodes) { var n = 0; if (Array.isArray(nodes)) for (var i = 0; i < nodes.length; i++) if (nodes[i] && nodes[i].type === 'text') n += String(nodes[i].text || '').length; return n; }
function estLines(len, w, fs) { var cpl = Math.max(6, Math.floor(w / (fs * 0.5))); return Math.max(1, Math.ceil(len / cpl)); }

// ── the work ─────────────────────────────────────────────────────────────────
async function compute(model) {
  var inputs = toInputs(model);
  var W = clamp(Math.round(num(inputs.width, 794)), 100, 8000);
  var H = clamp(Math.round(num(inputs.height, 1123)), 100, 8000);

  var theme = str(inputs.theme) || 'system';
  var THEME_SPECS = {
    sanctuary: { marginX: 0.115, marginY: 0.1, footerH: 0.036, bodyScale: 0.0158, lineH: 1.65, hScale: { 1: 2.0, 2: 1.48, 3: 1.2, 4: 1.05 } },
    editorial: { marginX: 0.095, marginY: 0.085, footerH: 0.034, bodyScale: 0.0165, lineH: 1.56, hScale: { 1: 2.55, 2: 1.68, 3: 1.28, 4: 1.05 } },
    swiss: { marginX: 0.075, marginY: 0.07, footerH: 0.034, bodyScale: 0.016, lineH: 1.44, hScale: { 1: 2.35, 2: 1.5, 3: 1.18, 4: 1.0 } },
    technical: { marginX: 0.075, marginY: 0.07, footerH: 0.034, bodyScale: 0.0155, lineH: 1.48, hScale: { 1: 1.95, 2: 1.42, 3: 1.16, 4: 1.0 } },
  };
  var themeSpec = Object.prototype.hasOwnProperty.call(THEME_SPECS, theme) ? THEME_SPECS[theme] : null;
  var isStyledTheme = Boolean(themeSpec);

  var palette = await toolSurface(Object.assign({}, inputs, {
    ground: theme === 'dark' ? 'ink' : (theme === 'light' || isStyledTheme) ? 'surface' : inputs.ground,
  }), {}, model);
  var marginX = Math.round(W * (themeSpec ? themeSpec.marginX : 0.085) * Number(palette.surfaceSpacing));
  var marginY = Math.round(H * (themeSpec ? themeSpec.marginY : 0.075) * Number(palette.surfaceSpacing));
  var footerH = Math.round(H * (themeSpec ? themeSpec.footerH : 0.03));
  var contentW = W - 2 * marginX;
  var contentH = H - 2 * marginY - footerH;

  // Multi-column pages: content flows down N columns per page, then onto the next page.
  // The browser (CSS column-count) balances each page's blocks across the columns; the
  // hook only decides which blocks land on which page, budgeting the column WIDTH for
  // height estimates and contentH×N of total column area per page. N=1 is unchanged.
  var cols = clamp(Math.round(num(inputs.columns, 1)), 1, 3);
  var colGap = Math.round(W * 0.04);
  var colW = cols > 1 ? Math.round((contentW - (cols - 1) * colGap) / cols) : contentW;

  var bodySize = clamp(Math.round(W * (themeSpec ? themeSpec.bodyScale : 0.017)), 9, 28);
  var lineH = themeSpec ? themeSpec.lineH : 1.5;
  var captionSize = clamp(Math.round(W * 0.0145), 8, 22);
  var footerSize = clamp(Math.round(W * 0.013), 8, 18);
  var H_SCALE = themeSpec ? themeSpec.hScale : { 1: 2.1, 2: 1.6, 3: 1.28, 4: 1.08 };

  var accent = palette.surfaceAccent;
  var paperBg = palette.surfacePaper;
  var ink = palette.surfaceInk;
  var muted = palette.surfaceMuted;
  var tableLine = palette.surfaceEdge;
  var headBg = palette.surfaceTint;
  var docFont = safeFont(inputs.font) || safeFont('brand');

  var rawMarkdown = str(inputs.markdown);
  var hasMarkdown = rawMarkdown.trim().length > 0;
  var d = hasMarkdown ? mdToDoc(rawMarkdown) : parseDoc(inputs.content);
  var top = Array.isArray(d.content) ? d.content : [];

  var docTitle = str(inputs.docTitle);
  if (hasMarkdown && (!docTitle.trim() || docTitle === 'Untitled document')) {
    var inferred = firstHeadingText(d);
    if (inferred) docTitle = inferred;
  }
  var showNums = inputs.pageNumbers !== false;

  var notices = Object.assign({}, palette.inputNotices || {});
  var showLogo = inputs.brandLogo === true;
  var docDate = str(inputs.docDate).trim();
  var logoUrl = '';
  if (showLogo) {
    var logoAsset = await resolveBrandLogo(isDarkHex(paperBg), false);
    if (logoAsset && typeof logoAsset.url === 'string' && isSafeImgUrl(logoAsset.url)) logoUrl = logoAsset.url;
    else notices.brandLogo = { tone: 'warning', text: brandLogoWarning(true) };
  }
  var hasHeader = Boolean(logoUrl || docDate);
  var logoH = clamp(Math.round(W * 0.04), 22, 44);
  var headerH = hasHeader
    ? (logoUrl ? logoH + Math.round(bodySize * 0.55) : 0) + (docDate ? Math.round(bodySize * 1.35) : 0) + Math.round(bodySize * 1.65)
    : 0;

  function estimateHeight(node) {
    switch (node.type) {
      case 'heading': {
        var hs = bodySize * (H_SCALE[clamp(Math.round(num(node.attrs && node.attrs.level, 2)), 1, 4)] || H_SCALE[2]);
        // Headings span all columns (see template.html), so estimate at full width.
        return estLines(textLen(node.content), contentW, hs) * hs * 1.25 + hs * 0.9;
      }
      case 'paragraph':
        return estLines(textLen(node.content), colW, bodySize) * bodySize * lineH + bodySize * 0.9;
      case 'bulletList': case 'orderedList': {
        var items = node.content || []; var h = bodySize * 0.4;
        for (var i = 0; i < items.length; i++) {
          var kids = items[i].content || []; var len = 0;
          for (var k = 0; k < kids.length; k++) len += textLen(kids[k].content || []);
          h += estLines(len, colW - bodySize, bodySize) * bodySize * lineH + bodySize * 0.3;
        }
        return h;
      }
      case 'blockquote': {
        var kk = node.content || []; var hh = bodySize;
        for (var j = 0; j < kk.length; j++) hh += estimateHeight(kk[j]);
        return hh;
      }
      case 'codeBlock':
        return (String((node.content && node.content[0] && node.content[0].text) || '').split('\n').length) * bodySize * 1.5 + bodySize;
      case 'horizontalRule': return bodySize * 1.5;
      case 'table': {
        var rows = node.content || []; var cols = 1;
        for (var rr = 0; rr < rows.length; rr++) cols = Math.max(cols, (rows[rr].content || []).length);
        var cw = contentW / Math.max(1, cols); var th = bodySize;   // table spans all columns
        for (var r = 0; r < rows.length; r++) {
          var cs = rows[r].content || []; var maxLines = 1;
          for (var c = 0; c < cs.length; c++) { var pk = cs[c].content || []; var l = 0; for (var pp = 0; pp < pk.length; pp++) l += textLen(pk[pp].content || []); maxLines = Math.max(maxLines, estLines(l, cw, bodySize * 0.94)); }
          th += maxLines * bodySize * 0.94 * 1.4 + bodySize * 0.8;
        }
        return th;
      }
      case 'image': {
        var iwm = str(node.attrs && node.attrs.width).match(/^(\d+(?:\.\d+)?)%$/);
        var ifrac = iwm ? clamp(num(iwm[1], 62), 8, 100) / 100 : 0.62;
        return Math.min(colW * ifrac, contentH * 0.7) + bodySize;
      }
      default: return bodySize * lineH;
    }
  }

  var pages = [];
  function newPage() { var p = { html: '' }; pages.push(p); return p; }
  var pg = newPage();
  var used = hasHeader ? headerH * cols : 0;
  var rowGap = Math.round(bodySize * 0.5);
  var pageBudget = contentH * cols;   // N columns of height contentH per page
  var pendingBreak = false;           // an explicit break waits for the NEXT content block
  for (var i = 0; i < top.length; i++) {
    var node = top[i];
    // Defer the new page to the next real content block, so a leading / trailing /
    // duplicate page break never leaves a blank page.
    if (node && node.type === 'pageBreak') { pendingBreak = true; continue; }
    var html = blockHtml(node);
    if (!html) continue;
    var need = estimateHeight(node);
    if (pendingBreak && pg.html) { pg = newPage(); used = 0; }
    else if (pg.html && used + need > pageBudget) { pg = newPage(); used = 0; }
    pendingBreak = false;
    pg.html += html;
    used += need + rowGap;
  }
  if (!pages.length) newPage();

  var total = pages.length;
  var hasFooter = showNums || !!docTitle;
  var out = [];
  for (var p = 0; p < pages.length; p++) {
    var pageObj = { html: pages[p].html, pageNo: p + 1, pageTotal: total, docTitle: docTitle, showNums: showNums, hasFooter: hasFooter };
    if (p === 0 && hasHeader) { pageObj.pageHeader = true; pageObj.logoUrl = logoUrl; pageObj.docDate = docDate; }
    out.push(pageObj);
  }

  var docStyle = [
    '--pw:' + W + 'px', '--ph:' + H + 'px',
    '--margin-x:' + marginX + 'px', '--margin-y:' + marginY + 'px', '--footer-h:' + footerH + 'px',
    '--body-size:' + bodySize + 'px', '--caption-size:' + captionSize + 'px', '--footer-size:' + footerSize + 'px',
    '--line-h:' + lineH,
    '--h1:' + r2(bodySize * H_SCALE[1]) + 'px', '--h2:' + r2(bodySize * H_SCALE[2]) + 'px',
    '--h3:' + r2(bodySize * H_SCALE[3]) + 'px', '--h4:' + r2(bodySize * H_SCALE[4]) + 'px',
    '--accent:' + accent, '--ink:' + ink, '--muted:' + muted,
    '--paper:' + paperBg, '--table-line:' + tableLine, '--head-bg:' + headBg,
    '--doc-font:' + docFont,
    '--cols:' + cols, '--col-gap:' + colGap + 'px',
  ].join(';');
  if (palette.surfaceAccentText) docStyle += ';--content-accent-text:' + palette.surfaceAccentText;
  if (logoUrl) docStyle += ';--logo-h:' + logoH + 'px';

  var patch = { inputNotices: notices, surfaceAccentText: palette.surfaceAccentText, isStyledTheme: isStyledTheme, pages: out, docStyle: docStyle, pageCount: total, mdSource: docToMarkdown(d) };
  if (hasHeader) patch.hasHeader = true;
  return patch;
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
