// SPDX-License-Identifier: MPL-2.0
/**
 * Template hydration.
 *
 * Tools write Handlebars-flavoured templates. The runtime hydrates them with
 * input values (and AssetRefs, which expose .url for direct use).
 *
 * WHY HANDLEBARS (and not EJS):
 *   - Logic-less. Templates can be authored by non-developers.
 *   - Safe by default. {{x}} escapes; {{{x}}} is opt-in raw.
 *   - No arbitrary JS in templates means no per-template XSS audit.
 *
 * Tools needing real logic use hooks.js. It is a sandboxed escape hatch where the
 * imperative surface is explicit and reviewable.
 */

import Handlebars from 'handlebars';
import { framingStyle, type Framing, type FramingFit } from './framing.ts';

// Helper arguments arrive from logic-less templates, so every helper treats its
// inputs as unknown and narrows/coerces immediately (String(...) / typeof).

// Register helpers once at module load. Kept tiny on purpose.
Handlebars.registerHelper('default', (val: unknown, fallback: unknown) => val ?? fallback);
Handlebars.registerHelper('upper', (s: unknown) => (typeof s === 'string' ? s.toUpperCase() : s));
Handlebars.registerHelper('lower', (s: unknown) => (typeof s === 'string' ? s.toLowerCase() : s));
Handlebars.registerHelper('eq', (a: unknown, b: unknown) => a === b);

// Data-format helpers (used by sibling text templates like template.ics / .vcf).
// icsStamp: a date / datetime-local value ("2026-06-20T14:30" or "2026-06-20")
// → the iCalendar basic form ("20260620T143000" / "20260620"). Returns '' for
// empty input. rfcText: escape a value for an iCalendar (RFC 5545) or vCard
// (RFC 6350) text field. Backslash, semicolon, comma and newlines are escaped.
Handlebars.registerHelper('icsStamp', (value: unknown) => {
  const s = String(value ?? '').trim();
  if (!s) return '';
  const digits = s.replace(/[-:]/g, '');
  const [d = '', t] = digits.split('T');
  if (t === undefined) return d;              // date only → YYYYMMDD
  return `${d}T${(t + '0000').slice(0, 6)}`;  // pad HHMM → HHMMSS
});
Handlebars.registerHelper('rfcText', (value: unknown) =>
  String(value ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'));
// csvCell: quote a CSV field per RFC 4180 only when it contains a comma, quote,
// or newline (doubling any embedded quotes). Used by sibling template.csv files.
Handlebars.registerHelper('csvCell', (value: unknown) => {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
});

// Directional markers an author can type at the very start of a field, and the
// arrow glyphs they map to. The marker is a single character plus a space:
//   "> " → "→ "   "< " → "← "   "^ " → "↑ "   "v " → "↓ "
// The arrow helper substitutes the glyph; the markdown helper (below) maps the
// same markers to per-direction <li> classes for bullet lists.
const ARROW_GLYPHS: Record<string, string> = { '>': '→', '<': '←', '^': '↑', 'v': '↓' };
const ARROW_CLASSES: Record<string, string> = { '>': 'md-arrow', '<': 'md-arrow-left', '^': 'md-arrow-up', 'v': 'md-arrow-down' };
// Char class shared by both helpers. Order keeps "^" out of the leading
// (negation) slot so it reads as a literal.
const LEADING_ARROW = /^\s*([<>^v])\s+/;

// arrow: swap a leading direction marker for its arrow glyph. This is the single-line
// counterpart to the markdown helper's arrow bullets, for fields like a button
// label where a full <ul> list would be wrong, but authors still reach for the
// keyboard marker rather than hunting for the glyph. Only a marker at the very
// start (after any leading space) and followed by a space is rewritten; a marker
// mid-text or without a trailing space is left alone. Returns a plain string so
// {{arrow x}} still HTML-escapes the label.
Handlebars.registerHelper('arrow', (text: unknown) =>
  (text == null ? '' : String(text).replace(LEADING_ARROW, (_, m: string) => (ARROW_GLYPHS[m] ?? m) + ' ')));

// Limited markdown → HTML. Supports **bold**, *italic*, ~~strikethrough~~,
// [links](url) and ![images](url) (both URL-allowlisted; see mdUrl below. An
// image carries class="md-image" so a tool can size it without a wrapper),
// "# "…"###### " headings (<h1>–<h6>), bullet lists (a block whose every line
// starts "- ", "* ", or a direction marker "> "/"< "/"^ "/"v "), numbered lists
// (every line "1. "/"2) "), GFM tables (a row of pipes over a "| --- |" delimiter
// row, emitted as <table class="md-table"> with md-align-left/center/right on the
// cells of an aligned column), paragraph breaks (blank line), and line breaks within
// a paragraph. Direction-marker items are tagged with a per-direction class
// (md-arrow / md-arrow-left / md-arrow-up / md-arrow-down) so tools can render
// them with the matching arrow marker. Most authors reach for a keyboard marker
// rather than hunting for the glyph. Ordered-list numbers are baked as real
// <span class="md-index"> nodes (not native <ol> markers or a CSS counter, both
// of which the vector export path drops) with list-style:none so they can't
// double; a tool can style/position .md-index for a hanging indent. Returns a
// SafeString so double-brace usage ({{markdown field}}) renders without
// double-escaping.
const MD_ESCAPE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const MD_BULLET = /^\s*([-*<>^v])\s+/;               // "- "/"* " or a direction marker
const MD_ORDERED = /^\s*\d+[.)]\s+/;                 // "1. "/"2) "
const MD_HEADING = /^\s*(#{1,6})\s+(\S.*)$/;         // "# "…"###### " + text
// A GFM table's delimiter row: "| --- | :---: | ---: |". It must hold a pipe, so a
// lone "---" under a line of text stays the text it has always been.
const MD_TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
/** A table row's cells: outer pipes dropped, "\|" kept as a pipe inside a cell. */
function mdCells(line: string): string[] {
  const inner = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  return inner.split(/(?<!\\)\|/).map((cell) => cell.replace(/\\\|/g, '|').trim());
}
/** Where a GFM table starts in a run of lines: a row with a pipe, then a delimiter row
 *  with a pipe and the same number of cells. -1 when the run holds none. */
function mdTableStart(lines: string[], from: number): number {
  for (let i = from; i + 1 < lines.length; i++) {
    const rule = lines[i + 1]!;
    if (!lines[i]!.includes('|') || !rule.includes('|') || !MD_TABLE_RULE.test(rule)) continue;
    if (mdCells(lines[i]!).length === mdCells(rule).length) return i;
  }
  return -1;
}
const MD_IMAGE = /!\[([^\]]*)\]\(([^)\s]+)\)/g;      // ![alt](url)   - must run BEFORE links
const MD_LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;        // [text](url)

// A URL is usable only if it names an allowed scheme or names no scheme at all
// (relative / scheme-relative / fragment / query). Everything else, such as javascript:,
// vbscript:, or file:, is dropped, and the caller renders the plain text instead.
// The probe undoes the earlier &-escape and strips control/whitespace characters
// first, so `java\tscript:` and `javascript&#58;`-style smuggling can't slip a
// scheme past the test. Images get data:/blob: on top of the link schemes: a
// pasted or host-resolved asset URL is one of those far more often than not.
const MD_LINK_SCHEMES = /^(https?|mailto|tel):/i;
const MD_IMAGE_SCHEMES = /^(https?|data|blob):/i;
function mdUrl(raw: string, allowed: RegExp): string {
  const s = raw.trim();
  if (!s) return '';
  const probe = s.replace(/&amp;/g, '&').replace(/[\u0000-\u0020]+/g, '');
  const ok = /^(\/\/|\/|\.|#|\?)/.test(probe) || !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(probe)
    ? true                                  // no scheme → relative-ish, allowed
    : allowed.test(probe);
  return ok ? s.replace(/"/g, '&quot;') : '';
}
Handlebars.registerHelper('markdown', (text: unknown) => {
  if (text == null || text === '') return new Handlebars.SafeString('');
  // Fold the three HTML-escape passes (&, <, >) into a single scan. Markdown runs
  // per block on every keystroke for color-block/dynamic-layout/quotes. Output is
  // identical to the sequential replaces (the engine doesn't re-scan replacements).
  // Escape FIRST, then introduce the fixed tag set by operating on already-escaped
  // text: no piece of author text (cell, link label, alt) can ever emit a live tag.
  // Each finished tag is parked in a placeholder until every pass has run, so no later
  // pass can match text inside an attribute. A link inside a picture's alt text, or an
  // asterisk in a query string, would otherwise close the quote it is written in.
  const inline = (raw: string): string => {
    const tags: string[] = [];
    const park = (tag: string): string => `\u0000${tags.push(tag) - 1}\u0000`;
    return raw
      .replace(/\u0000/g, '')
      .replace(/[&<>]/g, (c) => MD_ESCAPE[c] ?? c)
      .replace(MD_IMAGE, (whole, alt: string, url: string) => {
        const safe = mdUrl(url, MD_IMAGE_SCHEMES);
        // No usable URL → keep the alt text (an empty alt leaves the markup literal,
        // which is the only honest thing to show when there's nothing to render).
        if (!safe) return alt || whole;
        return park(`<img class="md-image" src="${safe}" alt="${alt.replace(/"/g, '&quot;')}">`);
      })
      .replace(MD_LINK, (whole, label: string, url: string) => {
        // An address that holds a parked tag is a picture written where a URL belongs.
        if (url.includes('\u0000')) return whole;
        const safe = mdUrl(url, MD_LINK_SCHEMES);
        return safe ? `${park(`<a href="${safe}">`)}${label}${park('</a>')}` : label;
      })
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/~~(.+?)~~/g, '<del>$1</del>')
      .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
      .replace(/\u0000(\d+)\u0000/g, (_, i: string) => tags[Number(i)] ?? '');
  };
  // Render a run of consecutive non-heading lines: an unordered list (every line a
  // bullet / direction marker), an ordered list (every line "N."/"N)"), or a
  // paragraph (lines joined with <br>). The leading marker is stripped before
  // inlining so it can't read as italic or get HTML-escaped.
  // A GFM table: a header row, a delimiter row that sets each column's alignment, then
  // body rows. Emitted as a classed table (md-table, md-align-*) and left to the tool's
  // stylesheet, the way md-index and the arrow classes are. Every cell goes through
  // `inline`, so a cell is escaped like any other text. A body row with too few cells
  // is padded and one with too many is cut, as GFM does.
  const renderTable = (rows: string[]): string => {
    const head = mdCells(rows[0]!);
    const aligns = mdCells(rows[1]!).map((rule) =>
      (rule.startsWith(':') && rule.endsWith(':') ? 'center' : rule.endsWith(':') ? 'right' : rule.startsWith(':') ? 'left' : ''));
    const cell = (tag: string, text: string, c: number): string =>
      `<${tag}${aligns[c] ? ` class="md-align-${aligns[c]}"` : ''}>${inline(text)}</${tag}>`;
    const body = rows.slice(2).map((row) => {
      const cells = mdCells(row);
      return `<tr>${head.map((_, c) => cell('td', cells[c] ?? '', c)).join('')}</tr>`;
    }).join('');
    return `<table class="md-table"><thead><tr>${head.map((text, c) => cell('th', text, c)).join('')}</tr></thead>${body ? `<tbody>${body}</tbody>` : ''}</table>`;
  };
  const renderRun = (all: string[]): string => {
    // A table inside the run splits the run: the lines before, the table, the rest.
    const at = mdTableStart(all, 0);
    if (at >= 0) {
      let end = at + 2;
      while (end < all.length && all[end]!.includes('|')) end += 1;
      return (at > 0 ? renderRun(all.slice(0, at)) : '') + renderTable(all.slice(at, end)) + (end < all.length ? renderRun(all.slice(end)) : '');
    }
    const lines = all;
    if (lines.every((l) => MD_BULLET.test(l))) {
      const items = lines.map((l) => {
        const arrowClass = ARROW_CLASSES[l.match(MD_BULLET)?.[1] ?? ''];
        const cls = arrowClass ? ` class="${arrowClass}"` : '';
        return `<li${cls}>${inline(l.replace(MD_BULLET, ''))}</li>`;
      }).join('');
      return `<ul>${items}</ul>`;
    }
    if (lines.every((l) => MD_ORDERED.test(l))) {
      const items = lines.map((l, i) =>
        `<li><span class="md-index">${i + 1}.</span> ${inline(l.replace(MD_ORDERED, ''))}</li>`).join('');
      return `<ol style="list-style:none">${items}</ol>`;
    }
    return `<p>${lines.map((l) => inline(l)).join('<br>')}</p>`;
  };
  const html = String(text)
    .split(/\n{2,}/)
    .filter((b) => b.trim())
    .map((block) => {
      const lines = block.split('\n').filter((l) => l.trim() !== '');
      // Headings are block-level: a "# "…"###### " line becomes <h1>–<h6> and breaks
      // the surrounding run, so a heading directly above body text (no blank line)
      // still renders as its own element rather than folding into the paragraph.
      const out: string[] = [];
      let run: string[] = [];
      const flushRun = () => { if (run.length) { out.push(renderRun(run)); run = []; } };
      for (const line of lines) {
        const h = line.match(MD_HEADING);
        if (h) {
          flushRun();
          const level = h[1]!.length;                // MD_HEADING always captures groups 1 & 2
          out.push(`<h${level}>${inline(h[2]!)}</h${level}>`);
        } else {
          run.push(line);
        }
      }
      flushRun();
      return out.join('');
    })
    .join('');
  return new Handlebars.SafeString(html);
});

// AssetRef helper: lets templates write {{asset logo}} to get the URL safely,
// or {{asset logo "width"}} to get the width property.
Handlebars.registerHelper('asset', (ref: unknown, field: unknown) => {
  if (!ref || typeof ref !== 'object') return '';
  if (typeof field === 'string') {
    const v: unknown = Reflect.get(ref, field);
    return v ?? '';
  }
  const url: unknown = Reflect.get(ref, 'url');
  return url ?? '';
});

// Framing helper (plans/148): {{framing "imageFraming"}} emits BOTH the CSS that
// places the image and the marker the shell's on-canvas overlay binds to, so one
// call is the whole recipe:
//
//   <img src="{{asset image}}" {{framing "imageFraming"}}>
//   → style="object-fit:cover;object-position:32% 40%;transform:…" data-framing="imageFraming"
//
// The argument is the framing input's ID, not its value: the helper needs the id
// for the marker, and Handlebars gives a helper no way to recover the name of a
// value it was handed. The value is read back off the root context (the hydrated
// values object), which is also why `fit=` takes the FIT INPUT'S ID.
//
// Inside a {{#each}} over a blocks input, block sub-fields cannot be a `vector`
// (the schema has no such sub-field type), so framing lives as four sibling
// numbers named <base>Zoom / <base>X / <base>Y / <base>Rotate. Name the base and
// the block, and the helper reads the CURRENT block context instead:
//
//   {{framing "bg" block="blocks" index=@index}}
//   → … data-framing="blocks:0:bg"
//
// Either way the emitted CSS is framingStyle()'s, so the canvas, every export
// path and the hooks' frameRect() agree by construction.
const FIT_VALUES = new Set(['cover', 'contain']);
function readFit(v: unknown): FramingFit {
  const s = String(v ?? '').toLowerCase();
  return FIT_VALUES.has(s) ? (s as FramingFit) : 'cover';
}
Handlebars.registerHelper('framing', function (
  this: unknown,
  idArg: unknown,
  options?: { hash?: Record<string, unknown>; data?: { root?: Record<string, unknown> } },
) {
  const esc = Handlebars.escapeExpression;
  const id = String(idArg ?? '').trim();
  if (!id) return new Handlebars.SafeString('');
  const hash = options?.hash ?? {};
  const root = (options?.data?.root ?? {}) as Record<string, unknown>;
  const blockId = hash.block != null ? String(hash.block) : '';

  let framing: Framing;
  let fitRaw: unknown;
  let marker: string;

  if (blockId) {
    // Block mode: four sibling numbers on the current row.
    const row = (this && typeof this === 'object' ? this : {}) as Record<string, unknown>;
    framing = {
      zoom: Number(row[`${id}Zoom`]),
      x: Number(row[`${id}X`]),
      y: Number(row[`${id}Y`]),
      rotate: Number(row[`${id}Rotate`]),
      pitch: Number(row[`${id}Pitch`]),
      yaw: Number(row[`${id}Yaw`]),
    };
    // `<base>Fit` on the row (a per-row toggle), else a top-level one of the same
    // name (one toggle for every row).
    fitRaw = hash.fit != null ? root[String(hash.fit)] ?? hash.fit : (row[`${id}Fit`] ?? root[`${id}Fit`]);
    const idx = Number(hash.index);
    marker = `${blockId}:${Number.isFinite(idx) ? idx : 0}:${id}`;
  } else {
    const v = root[id];
    framing = (v && typeof v === 'object' ? v : {}) as Framing;
    // Default companion select: imageFraming → imageFit, bgFraming → bgFit.
    const fitId = hash.fit != null ? String(hash.fit) : id.replace(/Framing$/, '') + 'Fit';
    fitRaw = root[fitId] ?? (hash.fit != null ? hash.fit : undefined);
    marker = id;
  }

  // persp= overrides the viewing distance the pitch/yaw envelope projects through
  // (FRAMING_PERSPECTIVE otherwise). A tool that wants a flatter correction on a
  // small slot raises it; one that wants a stronger tilt lowers it.
  const perspRaw = Number(hash.persp);
  const style = framingStyle(framing, readFit(fitRaw), Number.isFinite(perspRaw) && perspRaw > 0 ? perspRaw : undefined);
  const extra = hash.style != null ? `;${String(hash.style)}` : '';
  return new Handlebars.SafeString(`style="${esc(style + extra)}" data-framing="${esc(marker)}"`);
});

// Media helper: {{media logo}} emits the element that PLAYS the asset:
//   • still raster / vector → <img> (byte-identical to <img src="{{asset logo}}">),
//   • lottie                → a <div data-lottie-src> marker the shell's enhancer fills,
//   • video                 → a muted looping <video> (autoplay, playsinline).
// So a template can drop in ANY asset kind without an if/else, and a plain <img>
// never silently breaks when the user picks a video. Playback is tunable via the
// options hash: {{media hero controls=true loop=false autoplay=false fit="cover"}}.
// Output is raw HTML (SafeString), so every interpolated value is escaped. This is the
// same discipline the `markdown` helper follows. Concrete <video>/lottie behaviour
// (autoplay policy, leak reaping, export frame capture) is the shell's job; this
// helper only builds the string, keeping the engine DOM-free.
function mediaBool(v: unknown, dflt: boolean): boolean {
  if (v === undefined || v === null || v === '') return dflt;
  if (typeof v === 'boolean') return v;
  const s = String(v).toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'on';
}
Handlebars.registerHelper('media', (
  ref: unknown,
  options?: { hash?: Record<string, unknown>; data?: { root?: Record<string, unknown> } },
) => {
  const empty = new Handlebars.SafeString('');
  if (!ref || typeof ref !== 'object') return empty;
  const esc = Handlebars.escapeExpression;
  const get = (k: string): unknown => Reflect.get(ref, k);
  const url = get('url');
  if (typeof url !== 'string' || !url) return empty;
  const type = String(get('type') ?? '');
  const meta = (get('meta') && typeof get('meta') === 'object' ? get('meta') : {}) as Record<string, unknown>;
  const hash = options?.hash ?? {};
  const cls = hash.class != null ? ` class="${esc(String(hash.class))}"` : '';
  // framing="imageFraming" (an input ID, as with the {{framing}} helper) places
  // the still/video with the shared recipe and stamps the overlay marker, so a
  // {{media}} slot gets the same uniform pan/zoom/rotate as a hand-written <img>.
  const root = (options?.data?.root ?? {}) as Record<string, unknown>;
  const framingId = hash.framing != null ? String(hash.framing) : '';
  const framingCss = framingId
    ? framingStyle(
        (root[framingId] && typeof root[framingId] === 'object' ? root[framingId] : {}) as Framing,
        readFit(root[hash.fit != null ? String(hash.fit) : framingId.replace(/Framing$/, '') + 'Fit'] ?? hash.fit),
      )
    : '';
  const styleText = [framingCss, hash.style != null ? String(hash.style) : ''].filter(Boolean).join(';');
  const marker = framingId ? ` data-framing="${esc(framingId)}"` : '';
  const style = styleText ? ` style="${esc(styleText)}"${marker}` : marker;

  if (type === 'lottie' || /\.json($|\?|#)/i.test(url)) {
    const loop = mediaBool(hash.loop, true) ? '1' : '0';
    const autoplay = mediaBool(hash.autoplay, true) ? '1' : '0';
    const fit = hash.fit === 'cover' ? 'cover' : 'contain';
    return new Handlebars.SafeString(
      `<div${cls} data-lottie-src="${esc(url)}" data-lottie-loop="${loop}" data-lottie-autoplay="${autoplay}" data-lottie-fit="${fit}"${style}></div>`,
    );
  }
  if (type === 'video' || /\.(mp4|m4v|mov|webm)($|\?|#)/i.test(url)) {
    const poster = typeof meta.posterUrl === 'string' && meta.posterUrl ? ` poster="${esc(meta.posterUrl)}"` : '';
    // A stable key lets the shell's video-mount enhancer restore playback position
    // across the tool canvas's per-paint rebuilds (so the clip doesn't restart at 0).
    // Prefer an explicit key= option, else the asset id. Both are per-instance stable.
    const keyRaw = hash.key != null ? String(hash.key) : (typeof get('id') === 'string' ? String(get('id')) : url);
    // muted + playsinline are mandatory for the browser to allow autoplay.
    const flags = [
      mediaBool(hash.autoplay, true) ? 'autoplay' : '',
      mediaBool(hash.loop, true) ? 'loop' : '',
      mediaBool(hash.muted, true) ? 'muted' : '',
      mediaBool(hash.controls, false) ? 'controls' : '',
      'playsinline',
    ].filter(Boolean).join(' ');
    return new Handlebars.SafeString(`<video${cls} src="${esc(url)}" data-video-key="${esc(keyRaw)}"${poster} ${flags}${style}></video>`);
  }
  const alt = esc(String(hash.alt ?? meta.name ?? ''));
  return new Handlebars.SafeString(`<img${cls} src="${esc(url)}" alt="${alt}"${style}>`);
});

/**
 * Pre-process a Handlebars template source so each input-ID reference is
 * marked for the shell's click-to-focus / click-to-edit-in-place mapping.
 *
 * Text-content references are wrapped in HTML comment markers:
 * <!-- ci:id -->{{...id...}}<!-- /ci:id -->. The shell uses these markers
 * after hydration to find which rendered DOM nodes correspond to which input,
 * then adds data-canvas-input attributes so clicking an element can focus its
 * sidebar control (or, for a color/asset/select input, open it in place).
 *
 * References inside a tag's OWN attribute values (style="background:{{id}}",
 * <img src="{{asset id}}">) are the overwhelmingly common way a color or asset
 * input actually reaches the page. These get `data-canvas-input="id"` written
 * directly onto that tag instead: there's no text run to bracket with
 * comments here, so this skips the comment-marker indirection and bakes the
 * final attribute straight into the template source. A tag that already
 * declares its own data-canvas-input (e.g. a blocks-row template authoring
 * "boxes:{{@index}}" by hand) is left alone; the author's mapping wins.
 *
 * Either way, an expression referencing several ids is tagged for the first
 * one it mentions (positionally). That is enough for the shell's mapping. Block
 * helpers ({{#…}}/{{/…}}), comments ({{!…}}), and partials ({{>…}}) are
 * skipped regardless of position.
 */
/** SVG presentation paint attributes → the Penpot shape property they set (plans/222). */
const PAINT_ATTR: Record<string, 'fill' | 'strokeColor'> = {
  fill: 'fill', stroke: 'strokeColor', 'stop-color': 'fill', 'flood-color': 'fill', 'lighting-color': 'fill',
};
/** CSS paint properties → the Penpot property. `color` is a shape's TEXT colour,
 *  kept distinct from `fill` (a surface/background) so a producer binds the right
 *  shape; `border`-shorthand is excluded on purpose (its value is width+style+colour,
 *  so the referenced input may not be the colour). */
const PAINT_CSS: Record<string, 'fill' | 'strokeColor' | 'textFill'> = {
  color: 'textFill', background: 'fill', 'background-color': 'fill', fill: 'fill', stroke: 'strokeColor',
  'border-color': 'strokeColor', 'border-top-color': 'strokeColor', 'border-right-color': 'strokeColor',
  'border-bottom-color': 'strokeColor', 'border-left-color': 'strokeColor', 'outline-color': 'strokeColor',
};

export function annotateTemplate(source: string, inputIds: string[]): string {
  if (!inputIds.length || source.includes('<!-- ci:')) return source;

  // One combined alternation over every input id (each captured so the matched id
  // can be read back), instead of a pair of per-id regexes scanned N times per
  // content segment. Each segment now takes a single triple-brace pass + a single
  // double-brace pass regardless of how many inputs the tool declares. An
  // expression referencing several ids is tagged for the first one it mentions
  // (positionally). That is enough for the shell's click-to-focus mapping.
  const idAlt = inputIds.map(id => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  // Triple-brace first so {{{ isn't also caught by the double-brace pattern.
  const triple = new RegExp(`\\{\\{\\{[^}]*\\b(${idAlt})\\b[^}]*\\}\\}\\}`, 'g');
  // Double-brace: skip block/comment/partial/nested-brace openers, and don't
  // match {{ that is part of {{{ … }}} (lookbehind + lookahead).
  const double = new RegExp(`(?<!\\{)\\{\\{(?![{#/!>^])[^}]*\\b(${idAlt})\\b[^}]*\\}\\}(?!\\})`, 'g');
  // Same two patterns, non-global. Used with .exec() against one whole tag string
  // at a time (the attribute case below), where a fresh from-index-0 search is
  // wanted each call rather than a stateful global-regex resume position.
  const tripleAttr = new RegExp(`\\{\\{\\{[^}]*\\b(${idAlt})\\b[^}]*\\}\\}\\}`);
  const doubleAttr = new RegExp(`(?<!\\{)\\{\\{(?![{#/!>^])[^}]*\\b(${idAlt})\\b[^}]*\\}\\}(?!\\})`);

  function annotateContent(text: string): string {
    text = text.replace(triple, (m, id: string) => `<!-- ci:${id} -->${m}<!-- /ci:${id} -->`);
    text = text.replace(double, (m, id: string) => `<!-- ci:${id} -->${m}<!-- /ci:${id} -->`);
    return text;
  }

  // A closing tag has no attributes to reference anything (and no room to add
  // one without producing invalid markup); a doctype/comment-like `<!` tag is
  // never a real element either. Otherwise, the first id the tag's own
  // attribute text mentions gets baked in as a literal data-canvas-input
  // attribute, inserted just before the tag's closing `>` (or, for a
  // self-closing tag, just before the `/>`).
  // Which paint properties an element sets FROM an input, for applied-token
  // bindings (plans/222): "<penpotProp>:<inputId>" pairs, e.g. "fill:bg;textFill:fg".
  // The runtime later resolves each input id to the token it inherits (getHydrated →
  // resolvePaintBindings) and rewrites this to `data-lolly-bind`; a literal input
  // resolves to nothing and is dropped. First occurrence of each property wins.
  const idInValue = new RegExp(`\\{\\{[^}]*\\b(${idAlt})\\b`);
  const attrRe = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  const cssDeclRe = /([\w-]+)\s*:\s*([^;]*)/g;
  function paintMarker(tag: string): string {
    const pairs: string[] = [];
    const seen = new Set<string>();
    const add = (prop: string, id: string): void => { if (!seen.has(prop)) { seen.add(prop); pairs.push(`${prop}:${id}`); } };
    attrRe.lastIndex = 0;
    let am = attrRe.exec(tag);
    while (am) {
      const name = am[1]!.toLowerCase();
      const value = am[2] ?? am[3] ?? '';
      if (name === 'style') {
        cssDeclRe.lastIndex = 0;
        let dm = cssDeclRe.exec(value);
        while (dm) {
          const prop = PAINT_CSS[dm[1]!.toLowerCase()];
          const idm = prop ? idInValue.exec(dm[2] ?? '') : null;
          if (prop && idm) add(prop, idm[1]!);
          dm = cssDeclRe.exec(value);
        }
      } else {
        const prop = PAINT_ATTR[name];
        if (prop) { const idm = idInValue.exec(value); if (idm) add(prop, idm[1]!); }
      }
      am = attrRe.exec(tag);
    }
    return pairs.join(';');
  }

  function annotateTagAttrs(tag: string): string {
    if (tag.startsWith('</') || tag.startsWith('<!')) return tag;
    const m = tripleAttr.exec(tag) || doubleAttr.exec(tag);
    if (!m) return tag;
    const canvasAttr = /\sdata-canvas-input=/.test(tag) ? '' : ` data-canvas-input="${m[1]!}"`;
    const paint = /\sdata-lolly-paint=/.test(tag) ? '' : paintMarker(tag);
    const paintAttr = paint ? ` data-lolly-paint="${paint}"` : '';
    if (!canvasAttr && !paintAttr) return tag;
    const selfClose = /\/\s*>$/.exec(tag);
    const insertAt = selfClose ? tag.length - selfClose[0].length : tag.length - 1;
    const before = tag.slice(0, insertAt).replace(/\s+$/, '');
    return `${before}${canvasAttr}${paintAttr}${selfClose ? ' />' : '>'}`;
  }

  // Walk the source splitting into content and tag segments. Tag ATTRIBUTE text
  // is scanned for id references (see annotateTagAttrs); only content segments
  // get the comment-marker treatment. Quote-aware scanning handles > inside
  // attribute values (e.g. alt="a > b") correctly.
  const result: string[] = [];
  let i = 0;
  let contentStart = 0;

  while (i < source.length) {
    if (source[i] !== '<') { i++; continue; }

    result.push(annotateContent(source.slice(contentStart, i)));
    const tagStart = i++;

    let quoteChar = '';
    while (i < source.length) {
      const ch = source[i++];
      if (quoteChar) {
        if (ch === quoteChar) quoteChar = '';
      } else if (ch === '"' || ch === "'") {
        quoteChar = ch;
      } else if (ch === '>') {
        break;
      }
    }

    const tag = annotateTagAttrs(source.slice(tagStart, i));
    result.push(tag);
    contentStart = i;

    // <script>/<style> hold raw text (JS/CSS) that may itself contain < and >
    // (comparison operators, CSS comments). Emit their contents verbatim so a
    // stray angle bracket can't desync the tag scanner and suppress annotation
    // for the rest of the template. The closing tag is handled by the next pass.
    const raw = /^<(script|style)(?:\s|>)/i.exec(tag);
    if (raw && !tag.endsWith('/>')) {
      const close = new RegExp(`</${raw[1]}\\s*>`, 'i').exec(source.slice(i));
      if (close) {
        const rawEnd = i + close.index;
        result.push(source.slice(i, rawEnd)); // raw element body, unannotated
        i = rawEnd;
        contentStart = rawEnd;
      }
    }
  }

  result.push(annotateContent(source.slice(contentStart)));
  return result.join('');
}

/**
 * Resolve the `data-lolly-paint="<prop>:<inputId>"` markers `annotateTemplate` left
 * into `data-lolly-bind="<prop>:<tokenPath>"`, using `bindings` (input id → the
 * dotted token it inherits, from the runtime's resolved model) (plans/222). A
 * property whose input is a plain literal has no entry and is dropped; a marker
 * that resolves to nothing is removed entirely. The `.penpot` producers read the
 * resulting `data-lolly-bind`, so an input-driven tool's inherited colour survives
 * the flatten-to-hex that erases it everywhere else. A no-op (single `indexOf`)
 * when the render carries no markers, which is every tool with no token-linked
 * colour input.
 */
export function resolvePaintBindings(html: string, bindings: Record<string, string>): string {
  if (html.indexOf('data-lolly-paint') < 0) return html;
  return html.replace(/\sdata-lolly-paint="([^"]*)"/g, (_all, spec: string) => {
    const out: string[] = [];
    for (const pair of spec.split(';')) {
      const i = pair.indexOf(':');
      if (i < 0) continue;
      const prop = pair.slice(0, i).trim();
      const id = pair.slice(i + 1).trim();
      const path = bindings[id];
      if (prop && path) out.push(`${prop}:${path}`);
    }
    return out.length ? ` data-lolly-bind="${out.join(';')}"` : '';
  });
}

// Bounded LRU of compiled templates. The key is the (multi-KB) template source,
// so an unbounded Map would pin every template+raw variant ever hydrated in
// memory for the session. A Map preserves insertion order, so the oldest live
// key is always first. Re-inserting on hit marks it most-recent, and we evict
// from the front once over capacity.
const COMPILE_CACHE_MAX = 50;
const COMPILE_CACHE_SOURCE_BYTES = 4 * 1024 * 1024;
const compileCache = new Map<string, { compiled: Handlebars.TemplateDelegate; bytes: number }>();
let compileCacheBytes = 0;

/** Retained UTF-16 source/key allowance; excludes the compiler's AST and JS heap overhead. */
export function templateCacheStats() {
  return { entries: compileCache.size, sourceBytes: compileCacheBytes, maxEntries: COMPILE_CACHE_MAX, maxSourceBytes: COMPILE_CACHE_SOURCE_BYTES };
}

/**
 * @param templateSource the Handlebars template text
 * @param values  { inputId: value, ... } - from modelToValues()
 * @param opts.raw  Disable HTML escaping of `{{x}}`. Used for non-HTML data
 *   templates (template.ics/.vcf/.csv), where `{{x}}` must emit the value
 *   verbatim (each format escapes via its own helper: rfcText/csvCell).
 * @param opts.data  Handlebars data variables, read as `{{@name}}`: the runtime
 *   passes `canvasSize` (v1.293). A data variable cannot collide with an input id
 *   or an extra, and `@root` still points at the values.
 * @returns hydrated output
 */
export function hydrate(
  templateSource: string,
  values: Record<string, unknown>,
  { raw = false, data }: { raw?: boolean; data?: Record<string, unknown> } = {},
): string {
  const key = (raw ? 'r:' : 'h:') + templateSource;
  const runOpts = data ? { data } : undefined;
  const cached = compileCache.get(key);
  if (cached) {
    // Mark most-recently-used: delete + re-insert moves it to the end.
    compileCache.delete(key);
    compileCache.set(key, cached);
    return cached.compiled(values, runOpts);
  }
  const compiled = Handlebars.compile(templateSource, { noEscape: raw });
  // Compilation is lazy; a malformed template must not occupy retained capacity.
  const output = compiled(values, runOpts);
  const bytes = (key.length + templateSource.length) * 2;
  if (bytes <= COMPILE_CACHE_SOURCE_BYTES) {
    while (compileCache.size && (compileCache.size >= COMPILE_CACHE_MAX || compileCacheBytes + bytes > COMPILE_CACHE_SOURCE_BYTES)) {
      const oldest = compileCache.keys().next().value!;
      compileCacheBytes -= compileCache.get(oldest)!.bytes;
      compileCache.delete(oldest);
    }
    compileCache.set(key, { compiled, bytes });
    compileCacheBytes += bytes;
  }
  return output;
}
