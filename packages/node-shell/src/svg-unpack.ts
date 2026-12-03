// SPDX-License-Identifier: MPL-2.0
// Shared SVG collectors. The caller supplies an inert XML document.
import { extractSvgColors } from '../../../engine/src/svg-colors.ts';
import { sniffContainer } from '../../../engine/src/media-sniff.ts';
import { parseSvgPath } from '../../../engine/src/svg-path.ts';
import { pathBounds, pathFromSubPaths } from '../../../engine/src/geom/path.ts';
import type { PageText, TextBlock } from '../../../engine/src/pdf-text.ts';
import { readFontEmbedding } from './pdf-unpack/font-embedding.ts';
import { groupFontsByFamily, unpackFontFamily } from './pdf-unpack/fonts.ts';
import type { EmbeddedImage, EmbeddedImageScan, EmbeddedFont, ExtractedVector } from './pdf-unpack.ts';

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

// ── small pure decoders ─────────────────────────────────────────────────────────

/** Decode a base64 string to bytes (atob is a global in browsers and Node ≥16). */
function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64.replace(/\s+/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Parse a `data:` URI into its media type and bytes, or null if it is not one. */
export function parseDataUri(uri: string): { mime: string; bytes: Uint8Array } | null {
  const m = /^data:([^;,]*)((?:;[^,]*)*),(.*)$/is.exec(uri.trim());
  if (!m) return null;
  const mime = (m[1] || '').toLowerCase();
  const isB64 = /;base64/i.test(m[2] || '');
  const data = m[3] ?? '';
  try {
    const bytes = isB64 ? base64ToBytes(data) : new TextEncoder().encode(decodeURIComponent(data));
    return { mime, bytes };
  } catch { return null; }
}

/**
 * Stored pixel dimensions from a raster's own header - PNG, GIF and JPEG, the
 * formats a design SVG actually embeds. Returns null when the bytes carry no size
 * we can read without a decoder, so the caller falls back to the `<image>` attrs.
 */
export function rasterSize(bytes: Uint8Array): { w: number; h: number } | null {
  const b = bytes;
  // PNG: 8-byte signature, then an IHDR chunk whose width/height are big-endian u32.
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { w: dv.getUint32(16), h: dv.getUint32(20) };
  }
  // GIF: "GIF8", then logical-screen width/height as little-endian u16.
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) {
    return { w: b[6]! | (b[7]! << 8), h: b[8]! | (b[9]! << 8) };
  }
  // JPEG: walk the marker segments to the first Start-Of-Frame (0xC0..0xCF, minus
  // the non-frame 0xC4/0xC8/0xCC), whose payload holds height then width (big-endian).
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1]!;
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { w: (b[i + 7]! << 8) | b[i + 8]!, h: (b[i + 5]! << 8) | b[i + 6]! };
      }
      const len = (b[i + 2]! << 8) | b[i + 3]!;
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return null;
}

// ── element helpers ──────────────────────────────────────────────────────────────

function hrefOf(el: Element): string | null {
  return el.getAttribute('href')
    || el.getAttributeNS(XLINK_NS, 'href')
    || el.getAttribute('xlink:href');
}

function numAttr(el: Element, name: string): number {
  const v = parseFloat(el.getAttribute(name) || '');
  return Number.isFinite(v) ? v : 0;
}

// ── palette ──────────────────────────────────────────────────────────────────────

/** The distinct colours the SVG paints with - a thin pass-through to the engine's
 *  DOM-free extractor, which reads presentation attributes AND CSS declarations. */
export function svgPalette(svgText: string): string[] {
  return extractSvgColors(svgText);
}

// ── images ─────────────────────────────────────────────────────────────────────

/**
 * Every embedded raster. A data: `<image>` is decoded to bytes (dimensions from the
 * raster header, else the element's attributes); a linked (external or #-fragment)
 * href is COUNTED as skipped and never fetched.
 */
export function svgImages(doc: Document): EmbeddedImageScan {
  const images: EmbeddedImage[] = [];
  let skipped = 0;
  for (const el of Array.from(doc.querySelectorAll('image'))) {
    const href = hrefOf(el);
    if (!href) continue;
    const data = /^data:/i.test(href.trim()) ? parseDataUri(href) : null;
    if (data && /^image\//.test(data.mime)) {
      const size = rasterSize(data.bytes);
      images.push({
        bytes: data.bytes,
        mime: data.mime,
        width: size?.w || Math.round(numAttr(el, 'width')),
        height: size?.h || Math.round(numAttr(el, 'height')),
        colorSpace: null,
        page: 0,
      });
    } else {
      // Linked from elsewhere (http(s):, a file path, a #symbol) - named by its
      // presence, its bytes left where they live.
      skipped++;
    }
  }
  return { images, skipped, skippedFilters: [] };
}

// ── text ─────────────────────────────────────────────────────────────────────────

/**
 * Every `<text>` element's content, one block each, in document order - the honest
 * answer for an SVG. One whose text was outlined to `<path>` yields nothing, which
 * is the truth (same as a PDF whose text was converted to curves).
 */
export function svgTextContent(doc: Document): PageText {
  const blocks: TextBlock[] = [];
  for (const el of Array.from(doc.querySelectorAll('text'))) {
    const raw = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!raw) continue;
    const size = numAttr(el, 'font-size');
    const w = (el.getAttribute('font-weight') || '').trim();
    blocks.push({
      kind: 'paragraph',
      text: raw,
      size,
      bold: w === 'bold' || Number.parseInt(w, 10) >= 600,
      column: 0,
    });
  }
  const text = blocks.map((b) => b.text).join('\n\n');
  return { blocks, text, markdown: text, columns: 1, scanned: false, rotated: 0, order: 'geometric' };
}

// ── fonts ──────────────────────────────────────────────────────────────────────

const FONT_EXT: Record<string, EmbeddedFont['ext']> = {
  ttf: 'ttf', otf: 'otf', woff: 'woff', woff2: 'woff2',
};

/** Peel the family name out of a font-family declaration (first name, unquoted). */
function familyName(decl: string): string {
  const m = /font-family\s*:\s*([^;]+)/i.exec(decl);
  if (!m) return '';
  const first = (m[1] || '').split(',')[0] || '';
  return first.trim().replace(/^["']|["']$/g, '').trim();
}

/**
 * The @font-face rules in every `<style>` block.
 *
 * A `src: url(data:…)` face becomes downloadable bytes, its real format read from
 * the bytes themselves (not the possibly-lying `format()` hint) and its embedding
 * statement read from OS/2 where the bytes carry one. A family with no embedded
 * source becomes a names-only row: `installable: false`, embedding `unknown` - the
 * absence of a file is not a licence to go and find one.
 */
export function svgFonts(doc: Document): EmbeddedFont[] {
  const out: EmbeddedFont[] = [];
  const seen = new Set<string>();
  const css = Array.from(doc.querySelectorAll('style')).map((s) => s.textContent ?? '').join('\n');
  const faceRe = /@font-face\s*\{([^}]*)\}/gi;
  let m: RegExpExecArray | null;
  let guard = 0;
  while (guard++ < 500) {
    m = faceRe.exec(css);
    if (!m) break;
    const body = m[1] || '';
    const family = familyName(body) || 'Embedded font';
    // The first data: source in the src list, if any.
    const srcData = /url\(\s*(['"]?)(data:[^)'"]+)\1\s*\)/i.exec(body);
    if (srcData) {
      const data = parseDataUri(srcData[2] || '');
      if (data) {
        const sniffed = sniffContainer(data.bytes);
        const ext = (sniffed && FONT_EXT[sniffed]) || FONT_EXT[(/\.(ttf|otf|woff2|woff)\b/i.exec(body)?.[1] || '').toLowerCase()] || 'ttf';
        let embedding = { permission: 'unknown', noSubsetting: false, bitmapOnly: false, fsType: null } as EmbeddedFont['embedding'];
        // OS/2 only reads from a bare sfnt; woff/woff2 are wrapped, so they stay 'unknown'.
        if (ext === 'ttf' || ext === 'otf') {
          try { embedding = readFontEmbedding(data.bytes.buffer.slice(data.bytes.byteOffset, data.bytes.byteOffset + data.bytes.byteLength) as ArrayBuffer); }
          catch { /* keep unknown */ }
        }
        const key = `data:${family}:${data.bytes.length}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ name: family, family, ext, bytes: data.bytes, subset: false, installable: true, embedding });
        continue;
      }
    }
    // Names-only: the family is referenced, its file is not in here.
    const key = `name:${family.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name: family, family, ext: 'ttf', bytes: new Uint8Array(0),
      subset: false, installable: false,
      embedding: { permission: 'unknown', noSubsetting: false, bitmapOnly: false, fsType: null },
    });
  }
  return out;
}

/** Count non-whitespace text characters per family across an SVG's `<text>` elements. */
export function svgFontShares(doc: Document): Map<string, number> {
  const counts = new Map<string, number>();
  for (const el of Array.from(doc.querySelectorAll('text'))) {
    const chars = (el.textContent ?? '').replace(/\s+/g, '').length;
    if (!chars) continue;
    let cur: Element | null = el;
    let raw = '';
    while (cur && !raw) {
      const style = cur.getAttribute('style') ?? '';
      const fromStyle = familyName(style);
      raw = fromStyle || (cur.getAttribute('font-family') ?? '').trim();
      cur = cur.parentElement;
    }
    const fam = unpackFontFamily(raw);
    if (!fam) continue;
    const key = fam.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + chars);
  }
  return counts;
}

/** One row per family for an SVG, ordered by share of `<text>` content, system faces last. */
export function svgFontFamilies(doc: Document): EmbeddedFont[] {
  const fonts = svgFonts(doc);
  const seen = new Set(fonts.map((f) => unpackFontFamily(f.family || f.name).toLowerCase()));
  const shares = new Map<string, number>();
  for (const el of Array.from(doc.querySelectorAll('text'))) {
    const chars = (el.textContent ?? '').replace(/\s+/g, '').length;
    if (!chars) continue;
    let cur: Element | null = el;
    let raw = '';
    while (cur && !raw) {
      const style = cur.getAttribute('style') ?? '';
      const fromStyle = familyName(style);
      raw = fromStyle || (cur.getAttribute('font-family') ?? '').trim();
      cur = cur.parentElement;
    }
    const fam = unpackFontFamily(raw);
    if (!fam) continue;
    const key = fam.toLowerCase();
    shares.set(key, (shares.get(key) ?? 0) + chars);
    if (!seen.has(key)) {
      seen.add(key);
      fonts.push({
        name: fam, family: fam, ext: 'ttf', bytes: new Uint8Array(0),
        subset: false, installable: false,
        embedding: { permission: 'unknown', noSubsetting: false, bitmapOnly: false, fsType: null },
      });
    }
  }
  return groupFontsByFamily(fonts, shares);
}

// ── vectors (reusable marks) ─────────────────────────────────────────────────────

const DRAWABLE = 'path,rect,circle,ellipse,polygon,polyline,line,text';
const VECTOR_SHAPE = 'path,rect,circle,ellipse,polygon,polyline,line';
const NON_DRAWN_ANCESTOR = 'defs,symbol,clipPath,mask,pattern,marker';

type Matrix2D = [number, number, number, number, number, number];
const ID_MATRIX: Matrix2D = [1, 0, 0, 1, 0, 0];

function mulMatrix(a: Matrix2D, b: Matrix2D): Matrix2D {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function parseSvgTransform(raw: string | null): Matrix2D {
  if (!raw) return ID_MATRIX;
  let m: Matrix2D = ID_MATRIX;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    const fn = match[1]!;
    const args = match[2]!.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (args.some((n) => !Number.isFinite(n))) continue;
    let step: Matrix2D = ID_MATRIX;
    if (fn === 'matrix' && args.length === 6) step = args as Matrix2D;
    else if (fn === 'translate') step = [1, 0, 0, 1, args[0] ?? 0, args[1] ?? 0];
    else if (fn === 'scale') step = [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1, 0, 0];
    else if (fn === 'rotate') {
      const rad = ((args[0] ?? 0) * Math.PI) / 180;
      const cos = Math.cos(rad), sin = Math.sin(rad);
      const rot: Matrix2D = [cos, sin, -sin, cos, 0, 0];
      const cx = args[1] ?? 0, cy = args[2] ?? 0;
      step = cx || cy ? mulMatrix(mulMatrix([1, 0, 0, 1, cx, cy], rot), [1, 0, 0, 1, -cx, -cy]) : rot;
    }
    m = mulMatrix(m, step);
  }
  return m;
}

function chainTransform(el: Element, stopAt: Element): Matrix2D {
  const chain: Element[] = [];
  let cur: Element | null = el;
  while (cur && cur !== stopAt) {
    chain.push(cur);
    cur = cur.parentElement;
  }
  let m: Matrix2D = ID_MATRIX;
  for (let i = chain.length - 1; i >= 0; i--) {
    m = mulMatrix(m, parseSvgTransform(chain[i]!.getAttribute('transform')));
  }
  return m;
}

function isHiddenEl(el: Element, stopAt: Element): boolean {
  let cur: Element | null = el;
  while (cur && cur !== stopAt.parentElement) {
    const style = cur.getAttribute('style') ?? '';
    if (cur.getAttribute('display') === 'none' || cur.getAttribute('visibility') === 'hidden'
      || /display\s*:\s*none/i.test(style) || /visibility\s*:\s*hidden/i.test(style)) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

interface Box2D { x0: number; y0: number; x1: number; y1: number }

function elementBox(el: Element, root: Element): Box2D | null {
  const tag = el.tagName.toLowerCase();
  let local: Box2D | null = null;
  if (tag === 'rect' || tag === 'image') {
    const w = numAttr(el, 'width'), h = numAttr(el, 'height');
    if (w > 0 && h > 0) {
      const x = numAttr(el, 'x'), y = numAttr(el, 'y');
      local = { x0: x, y0: y, x1: x + w, y1: y + h };
    }
  } else if (tag === 'circle') {
    const r = numAttr(el, 'r');
    if (r > 0) {
      const cx = numAttr(el, 'cx'), cy = numAttr(el, 'cy');
      local = { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r };
    }
  } else if (tag === 'ellipse') {
    const rx = numAttr(el, 'rx'), ry = numAttr(el, 'ry');
    if (rx > 0 && ry > 0) {
      const cx = numAttr(el, 'cx'), cy = numAttr(el, 'cy');
      local = { x0: cx - rx, y0: cy - ry, x1: cx + rx, y1: cy + ry };
    }
  } else if (tag === 'line') {
    const x1 = numAttr(el, 'x1'), y1 = numAttr(el, 'y1'), x2 = numAttr(el, 'x2'), y2 = numAttr(el, 'y2');
    local = { x0: Math.min(x1, x2), y0: Math.min(y1, y2), x1: Math.max(x1, x2), y1: Math.max(y1, y2) };
  } else if (tag === 'polygon' || tag === 'polyline') {
    const nums = (el.getAttribute('points') ?? '').trim().split(/[\s,]+/).filter(Boolean).map(Number);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < nums.length; i += 2) {
      if (Number.isFinite(nums[i]) && Number.isFinite(nums[i + 1])) {
        x0 = Math.min(x0, nums[i]!); y0 = Math.min(y0, nums[i + 1]!);
        x1 = Math.max(x1, nums[i]!); y1 = Math.max(y1, nums[i + 1]!);
      }
    }
    if (Number.isFinite(x0)) local = { x0, y0, x1, y1 };
  } else if (tag === 'path') {
    const d = el.getAttribute('d') ?? '';
    if (d) {
      try {
        const b = pathBounds(pathFromSubPaths(parseSvgPath(d)));
        if (b) local = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
      } catch { /* malformed path */ }
    }
  }
  if (!local) return null;
  const m = chainTransform(el, root);
  const corners: Array<[number, number]> = [[local.x0, local.y0], [local.x1, local.y0], [local.x1, local.y1], [local.x0, local.y1]];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of corners) {
    const tx = m[0] * x + m[2] * y + m[4];
    const ty = m[1] * x + m[3] * y + m[5];
    x0 = Math.min(x0, tx); y0 = Math.min(y0, ty);
    x1 = Math.max(x1, tx); y1 = Math.max(y1, ty);
  }
  return { x0, y0, x1, y1 };
}

function hasVisibleFill(el: Element): boolean {
  const style = el.getAttribute('style') ?? '';
  const styleFill = /(?:^|;)\s*fill\s*:\s*([^;]+)/i.exec(style)?.[1]?.trim().toLowerCase();
  const fill = styleFill ?? (el.getAttribute('fill') ?? '').trim().toLowerCase();
  if (fill === 'none' || fill === 'transparent') return false;
  const styleOp = /(?:^|;)\s*(?:fill-)?opacity\s*:\s*([^;]+)/i.exec(style)?.[1]?.trim();
  const op = Number.parseFloat(styleOp ?? el.getAttribute('fill-opacity') ?? el.getAttribute('opacity') ?? '1');
  return !(Number.isFinite(op) && op <= 0);
}

function isPlainBackgroundShape(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'rect') {
    return numAttr(el, 'rx') === 0 && numAttr(el, 'ry') === 0 && hasVisibleFill(el);
  }
  if (tag === 'path' && hasVisibleFill(el)) {
    const d = el.getAttribute('d') ?? '';
    if (!d) return false;
    try {
      const subs = parseSvgPath(d);
      if (subs.length !== 1 || !subs[0]!.closed) return false;
      return subs[0]!.segments.every((s) => s.op !== 'C');
    } catch { return false; }
  }
  return false;
}

function parseViewBoxAttr(raw: string | null): { x: number; y: number; w: number; h: number } | null {
  if (!raw) return null;
  const parts = raw.trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n)) || !(parts[2]! > 0) || !(parts[3]! > 0)) return null;
  return { x: parts[0]!, y: parts[1]!, w: parts[2]!, h: parts[3]! };
}

function nonPercentNumAttr(el: Element, name: string): number {
  const raw = (el.getAttribute(name) ?? '').trim();
  if (!raw || raw.endsWith('%')) return 0;
  const v = Number.parseFloat(raw);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

function rootSvgMark(doc: Document): ExtractedVector | null {
  const root = doc.documentElement;
  if (!root || root.localName !== 'svg') return null;
  const ownShapes = Array.from(root.querySelectorAll(DRAWABLE)).filter((el) => {
    if (el.closest(NON_DRAWN_ANCESTOR)) return false;
    if ((el.parentElement?.closest('svg') as unknown) !== root) return false;
    return !isHiddenEl(el, root);
  });
  const ownVectors = ownShapes.filter((el) => el.matches(VECTOR_SHAPE));
  if (!ownVectors.length) return null;

  const notes: string[] = [];
  const noteCodes: string[] = [];
  const vb = parseViewBoxAttr(root.getAttribute('viewBox'));
  let artBox: Box2D | null = null;
  for (const el of ownShapes) {
    const b = elementBox(el, root);
    if (!b) continue;
    artBox = artBox
      ? { x0: Math.min(artBox.x0, b.x0), y0: Math.min(artBox.y0, b.y0), x1: Math.max(artBox.x1, b.x1), y1: Math.max(artBox.y1, b.y1) }
      : b;
  }

  let frame: { x: number; y: number; w: number; h: number };
  if (vb) {
    frame = vb;
  } else {
    const attrW = nonPercentNumAttr(root, 'width');
    const attrH = nonPercentNumAttr(root, 'height');
    if (attrW && attrH) {
      frame = { x: 0, y: 0, w: attrW, h: attrH };
      notes.push('No viewBox attribute on the root SVG, so scaling relies on width and height.');
      noteCodes.push('svg-missing-viewbox');
    } else if (artBox && artBox.x1 > artBox.x0 && artBox.y1 > artBox.y0) {
      frame = { x: artBox.x0, y: artBox.y0, w: artBox.x1 - artBox.x0, h: artBox.y1 - artBox.y0 };
      notes.push('No viewBox attribute on the root SVG, so the frame was measured from the artwork.');
      noteCodes.push('svg-missing-viewbox');
    } else {
      frame = { x: 0, y: 0, w: 1080, h: 1080 };
      notes.push('No viewBox attribute on the root SVG, so a default frame was used.');
      noteCodes.push('svg-missing-viewbox');
    }
  }

  if (artBox && (vb || (nonPercentNumAttr(root, 'width') && nonPercentNumAttr(root, 'height')))) {
    const eps = 0.5;
    if (artBox.x0 < frame.x - eps || artBox.y0 < frame.y - eps
      || artBox.x1 > frame.x + frame.w + eps || artBox.y1 > frame.y + frame.h + eps) {
      notes.push('Some artwork sits outside the SVG frame and may clip.');
      noteCodes.push('svg-outside-viewbox');
    }
  }

  const firstShape = ownShapes[0];
  if (firstShape && ownShapes.length > 1 && isPlainBackgroundShape(firstShape)) {
    const bgBox = elementBox(firstShape, root);
    if (bgBox) {
      const coversW = bgBox.x0 <= frame.x + frame.w * 0.025 && bgBox.x1 >= frame.x + frame.w * 0.975;
      const coversH = bgBox.y0 <= frame.y + frame.h * 0.025 && bgBox.y1 >= frame.y + frame.h * 0.975;
      if (coversW && coversH) {
        notes.push('Includes a full-size background rectangle.');
        noteCodes.push('svg-full-background');
      }
    }
  }

  const clone = root.cloneNode(true) as Element;
  clone.querySelectorAll('script, foreignObject').forEach((n) => n.remove());
  if (!clone.getAttribute('xmlns')) clone.setAttribute('xmlns', SVG_NS);
  if (!vb) clone.setAttribute('viewBox', `${frame.x} ${frame.y} ${frame.w} ${frame.h}`);
  if (!nonPercentNumAttr(clone, 'width')) clone.setAttribute('width', String(Math.round(frame.w)));
  if (!nonPercentNumAttr(clone, 'height')) clone.setAttribute('height', String(Math.round(frame.h)));

  // Fills come from drawn content outside <defs>/<symbol> so unused gradients do not pollute the swatches.
  const paintClone = root.cloneNode(true) as Element;
  paintClone.querySelectorAll('defs, symbol, svg svg').forEach((n) => n.remove());
  const fills = extractSvgColors(paintClone.innerHTML).slice(0, 12);

  const svg = clone.outerHTML;
  return {
    svg,
    width: Math.max(1, Math.round(frame.w)),
    height: Math.max(1, Math.round(frame.h)),
    page: 0,
    fills,
    shapes: ownShapes.length,
    reason: 'the SVG document',
    markKind: 'logo',
    ...(notes.length ? { notes, noteCodes } : {}),
  };
}

/**
 * Reusable marks as standalone SVGs: the root `<svg>` when it draws its own
 * artwork (with notes for missing `viewBox`, artwork outside the frame, and a
 * full-size background), plus `<symbol>`s and nested `<svg>`s that carry their
 * own frame.
 */
export function svgVectors(doc: Document): ExtractedVector[] {
  const out: ExtractedVector[] = [];
  const rootDefs = Array.from(doc.querySelectorAll('svg > defs')).map((d) => d.innerHTML).join('');
  const defs = rootDefs ? `<defs>${rootDefs}</defs>` : '';
  for (const el of Array.from(doc.querySelectorAll('symbol, svg svg'))) {
    const tag = el.tagName.toLowerCase();
    const vb = el.getAttribute('viewBox');
    let w = 0, h = 0, viewBox = vb || '';
    if (vb) {
      const p = vb.split(/[\s,]+/).map(Number);
      w = p[2] || 0; h = p[3] || 0;
    } else {
      w = numAttr(el, 'width'); h = numAttr(el, 'height');
      viewBox = `0 0 ${w} ${h}`;
    }
    if (!w || !h) continue;  // no frame without layout → skip rather than guess
    const inner = el.innerHTML;
    if (!inner.trim()) continue;
    // The shared defs ride along so a mark that paints with a common gradient or
    // clip still resolves when rendered - but the fill SWATCHES come from the
    // mark's OWN content, or every mark would advertise the whole document's
    // palette (a gradient the mark never references and all).
    const svg = `<svg xmlns="${SVG_NS}" xmlns:xlink="${XLINK_NS}" viewBox="${viewBox}" width="${w}" height="${h}">${defs}${inner}</svg>`;
    const shapes = el.querySelectorAll(DRAWABLE).length;
    if (!shapes) continue;
    out.push({
      svg,
      width: Math.round(w),
      height: Math.round(h),
      page: 0,
      fills: extractSvgColors(inner).slice(0, 12),
      shapes,
      reason: tag === 'symbol' ? 'a reusable symbol' : 'a nested drawing',
    });
  }
  if (!out.length) {
    const rootMark = rootSvgMark(doc);
    if (rootMark) out.push(rootMark);
  }
  return out;
}

