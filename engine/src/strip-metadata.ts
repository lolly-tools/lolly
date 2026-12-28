// SPDX-License-Identifier: MPL-2.0
// ─── Embedded-metadata stripper ──────────────────────────────────────────────
//
// The "removal" side of hidden data: lossless byte-level surgery that drops
// EXIF/XMP/ICC/IPTC/comment/editor cruft while keeping the pixels (or paint
// commands) byte-for-byte identical. This intentionally mirrors the
// stripJpeg/stripPng/SVG-clean logic in the strip-data tool's hook: tools run
// sandboxed and cannot import the engine, so that copy stays there and this
// typed one serves the shells directly (see file-metadata.ts for the read-side
// counterpart, which documents the same duplication). PDF is deliberately NOT
// handled here: it needs a real PDF library (host.pdf.strip in the shells).
// Audio (M4A/MP4, WAV, MP3, FLAC, Ogg Opus) is handled by strip-audio.ts, which
// stripMetadata() calls for those formats under the same fail-closed contract.
//
// A format this module cannot confidently parse is returned untouched rather
// than risk corrupting it. But "untouched" is only ever returned when there is
// nothing to remove. This is a PRIVACY control, so it must never fail open: if
// the surgery throws, or leaves any removable metadata behind, stripMetadata()
// throws instead of silently handing back an un-stripped original that a caller
// would present as a "clean" copy (verify-after-strip; see hasResidualMetadata).

// MULTI-PICTURE JPEGs (decided 2026-07-31, plans/61-deeprichpixels.md section 6 B2).
// A gain-map HDR JPEG (the kind Lolly's own `hdr=1` export writes) is an
// ordinary SDR JPEG whose second image (the gain map) rides past the EOI and is
// described by an APP2 "MPF" index. Dropping every APPn but APP0 therefore used
// to delete the index and leave the second image orphaned: a file that still
// decodes as the right SDR picture, but now carries megabytes of unexplained
// data past its EOI that the read-side flags as hidden appended content.
//
// The choice made here is DROP, not refuse: when a JPEG carries an MPF index,
// stripping removes the index AND every image after the primary, so the clean
// copy is a valid, single-image, ordinary SDR JPEG with byte-identical scan
// data. Rationale: "strip" is a privacy control whose promised output is a
// plain image, refusing would leave the user with no clean copy at all, and the
// SDR base is exactly what a non-HDR viewer was going to see anyway. The cost is
// stated plainly: a stripped gain-map JPEG is no longer HDR. Files with no MPF
// index (including motion photos, whose appended MP4 this module has never
// claimed to remove) are byte-for-byte unaffected by that rule.

import { concatBytes } from './bytes.ts';
import { readMpfIndex } from './file-metadata.ts';
import { AUDIO_STRIP_FORMATS, audioMetadataResidual, stripAudioMetadata, type AudioStripFormat } from './strip-audio.ts';

export type StripFormat = 'jpeg' | 'png' | 'svg' | AudioStripFormat;

/** Formats this module (or the shell's host.pdf.strip) can produce a clean copy of. */
const STRIPPABLE = new Set(['JPEG', 'PNG', 'SVG', 'PDF', 'MP4', 'WAV', 'MP3', 'FLAC', 'OGG']);

const isAudio = (format: string): format is AudioStripFormat => (AUDIO_STRIP_FORMATS as readonly string[]).includes(format);

/** True when `format` (as reported by extractFileMetadata / a C2PA sniff, e.g. "JPEG", "PDF", "WAV") can be cleaned: directly by stripMetadata() for jpeg/png/svg and the audio formats (MP4 covers M4A), or via host.pdf.strip() for pdf. */
export function isStrippableFormat(format: string | null | undefined): boolean {
  return !!format && STRIPPABLE.has(format.toUpperCase());
}

// ── JPEG: drop APP1 (EXIF/XMP), APP2 (ICC), APP13 (IPTC/Photoshop), COM ───────
// Keep APP0 (JFIF) and every image/scan segment untouched.

interface JpegSeg { marker: number; start: number; end?: number; sos?: boolean; }

function scanJpeg(bytes: Uint8Array): JpegSeg[] | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const segs: JpegSeg[] = [];
  let p = 2;
  while (p + 1 < bytes.length) {
    if (bytes[p] !== 0xff) break; // misaligned, bail, keep file intact
    let marker = bytes[p + 1]!;
    while (marker === 0xff && p + 2 < bytes.length) { p++; marker = bytes[p + 1]!; } // fill bytes
    if (marker === 0xd9) { segs.push({ marker, start: p, end: p + 2 }); break; } // EOI
    if (marker === 0xda) { segs.push({ marker, start: p, sos: true }); break; }  // SOS → entropy data
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) { // standalone, no length
      segs.push({ marker, start: p, end: p + 2 }); p += 2; continue;
    }
    if (p + 4 > bytes.length) break;
    const len = (bytes[p + 2]! << 8) | bytes[p + 3]!;
    if (len < 2 || p + 2 + len > bytes.length) break;
    segs.push({ marker, start: p, end: p + 2 + len });
    p += 2 + len;
  }
  return segs;
}

function stripJpeg(bytes: Uint8Array): Uint8Array {
  const segs = scanJpeg(bytes);
  if (!segs) return bytes;
  // See the module header: a multi-picture file's extra images are cut off with
  // the MPF index that describes them, so the clean copy is a single image.
  // `trailerStart` is the real end of the primary (its EOI), never a byte offset
  // the file merely claims, so this can only ever truncate at a marker boundary.
  const mpf = readMpfIndex(bytes);
  const cut = mpf ? mpf.trailerStart : bytes.length;
  const keep: Uint8Array[] = [bytes.subarray(0, 2)]; // SOI
  for (const s of segs) {
    if (s.sos) { keep.push(bytes.subarray(s.start, Math.max(cut, s.start))); continue; } // SOS + entropy data + EOI
    const isApp = s.marker >= 0xe0 && s.marker <= 0xef;
    const isCom = s.marker === 0xfe;
    if ((isApp && s.marker !== 0xe0) || isCom) continue; // drop metadata; keep APP0 (JFIF)
    keep.push(bytes.subarray(s.start, s.end));
  }
  return concatBytes(keep);
}

// ── PNG: drop tEXt / zTXt / iTXt / eXIf / tIME chunks, keep everything else ───

const PNG_STRIP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME', 'caBX']);

function stripPng(bytes: Uint8Array): Uint8Array {
  const keep: Uint8Array[] = [bytes.subarray(0, 8)]; // signature
  let p = 8;
  while (p + 8 <= bytes.length) {
    const len = ((bytes[p]! << 24) | (bytes[p + 1]! << 16) | (bytes[p + 2]! << 8) | bytes[p + 3]!) >>> 0;
    const type = String.fromCharCode(bytes[p + 4]!, bytes[p + 5]!, bytes[p + 6]!, bytes[p + 7]!);
    const end = p + 12 + len;
    if (end > bytes.length) break;
    if (!PNG_STRIP.has(type)) keep.push(bytes.subarray(p, end));
    p = end;
    if (type === 'IEND') break;
  }
  return concatBytes(keep);
}

// ── SVG: drop comments, <metadata>, editor-private namespaces/attrs, DOCTYPE,
// insignificant whitespace: every painting tag is emitted byte-for-byte ──────
// A small hand-rolled tokenizer (no DOM: this runs in browser/Tauri/CLI alike).

interface Tok {
  t: 'comment' | 'cdata' | 'doctype' | 'pi' | 'open' | 'self' | 'close' | 'text';
  raw: string;
  name?: string;
  attrs?: { name: string; value: string | null }[];
  isXmlDecl?: boolean;
}

function prefixOf(name: string): string {
  const c = name.indexOf(':');
  return c > 0 ? name.slice(0, c).toLowerCase() : '';
}

const DROP_EL_PREFIX = new Set(['sodipodi', 'inkscape', 'i', 'x']); // i:/x: = Adobe private
const DROP_EL_NAME = new Set(['metadata']);
const SPACE_SENSITIVE = new Set(['text', 'tspan', 'textpath', 'tref', 'style', 'title', 'desc', 'script']);
const DROP_XMLNS = new Set([
  'xmlns:inkscape', 'xmlns:sodipodi', 'xmlns:i', 'xmlns:x',
  'xmlns:dc', 'xmlns:cc', 'xmlns:rdf',
]);

function shouldDropElement(name: string): boolean {
  return DROP_EL_NAME.has(name.toLowerCase()) || DROP_EL_PREFIX.has(prefixOf(name));
}

/** `href` under any namespace prefix: an editor may bind xlink to a name of its own. */
const isHref = (name: string): boolean => /(?:^|:)href$/i.test(name);

function shouldDropAttr(name: string): boolean {
  if (name === 'xml:space') return false; // rendering-relevant, keep
  if (DROP_EL_PREFIX.has(prefixOf(name))) return true;
  if (DROP_XMLNS.has(name.toLowerCase())) return true;
  if (name === 'data-name') return true; // Illustrator layer names (privacy)
  return false;
}

function parseAttrs(s: string): { name: string; value: string | null }[] {
  const attrs: { name: string; value: string | null }[] = [];
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s">]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) && m[0]) {
    const value = m[2] != null ? m[2] : (m[3] != null ? m[3] : (m[4] != null ? m[4] : null));
    attrs.push({ name: m[1]!, value });
  }
  return attrs;
}

function parseTag(raw: string): Tok {
  const selfClose = raw.endsWith('/>');
  const inner = raw.slice(1, selfClose ? -2 : -1);
  if (inner[0] === '/') return { t: 'close', name: inner.slice(1).trim(), raw };
  const m = /^\s*([^\s/>]+)/.exec(inner);
  const name = m ? m[1]! : '';
  const attrs = m ? parseAttrs(inner.slice(m[0].length)) : [];
  return { t: selfClose ? 'self' : 'open', name, attrs, raw };
}

function tokenize(s: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  const n = s.length;
  while (i < n) {
    if (s[i] === '<') {
      if (s.startsWith('<!--', i)) {
        const end = s.indexOf('-->', i + 4);
        const close = end === -1 ? n : end + 3;
        toks.push({ t: 'comment', raw: s.slice(i, close) });
        i = close;
      } else if (s.startsWith('<![CDATA[', i)) {
        const end = s.indexOf(']]>', i + 9);
        const close = end === -1 ? n : end + 3;
        toks.push({ t: 'cdata', raw: s.slice(i, close) });
        i = close;
      } else if (s.startsWith('<!', i)) { // DOCTYPE / declaration
        const end = s.indexOf('>', i);
        const close = end === -1 ? n : end + 1;
        toks.push({ t: 'doctype', raw: s.slice(i, close) });
        i = close;
      } else if (s.startsWith('<?', i)) { // PI or xml declaration
        const end = s.indexOf('?>', i);
        const close = end === -1 ? n : end + 2;
        const raw = s.slice(i, close);
        toks.push({ t: 'pi', raw, isXmlDecl: /^<\?xml\s/i.test(raw) });
        i = close;
      } else { // element tag
        let j = i + 1, q = '';
        while (j < n) {
          const c = s[j]!;
          if (q) { if (c === q) q = ''; }
          else if (c === '"' || c === "'") q = c;
          else if (c === '>') break;
          j++;
        }
        const close = j < n ? j + 1 : n;
        toks.push(parseTag(s.slice(i, close)));
        i = close;
      }
    } else {
      const next = s.indexOf('<', i);
      const close = next === -1 ? n : next;
      toks.push({ t: 'text', raw: s.slice(i, close) });
      i = close;
    }
  }
  return toks;
}


// Embedded raster metadata uses the same strip and residual checks as standalone images.
interface EmbeddedBudget { count: number; bytes: number }
function embeddedRaster(value: string, budget: EmbeddedBudget): { bytes: Uint8Array; format: 'png' | 'jpeg' } | null {
  value = value.replace(/&#(x[0-9a-f]+|[0-9]+);|&(amp|lt|gt|quot|apos);/gi, (raw, number: string | undefined, name: string | undefined) => {
    if (number) { const point = parseInt(number.startsWith('x') ? number.slice(1) : number, number.startsWith('x') ? 16 : 10); return point <= 0x10ffff ? String.fromCodePoint(point) : raw; }
    return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[name!.toLowerCase()]!;
  });
  const match = /^data:image\/(png|jpe?g)(;base64)?,([\s\S]*)$/i.exec(value);
  if (!match) return null;
  if (!match[2] && /%(?![0-9a-f]{2})/i.test(match[3]!)) throw new Error('Invalid embedded image encoding.');
  if (++budget.count > 128 || match[3]!.length > 24 * 1024 * 1024) throw new Error('Embedded image cleaning exceeds the supported size limit.');
  let binary: string;
  if (match[2]) binary = atob(decodeURIComponent(match[3]!).replace(/\s/g, ''));
  else binary = match[3]!.replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  budget.bytes += binary.length;
  if (binary.length > 16 * 1024 * 1024 || budget.bytes > 32 * 1024 * 1024) throw new Error('Embedded image cleaning exceeds the supported size limit.');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    if (binary.charCodeAt(i) > 255) throw new Error('Invalid embedded image encoding.');
    bytes[i] = binary.charCodeAt(i);
  }
  const format = match[1]!.toLowerCase() === 'png' ? 'png' : 'jpeg';
  if (format === 'png') {
    if (!bytes.subarray(0, 8).every((byte, i) => byte === [137,80,78,71,13,10,26,10][i]) || bytes.length < 20) throw new Error('Invalid embedded PNG.');
    let offset = 8, ended = false;
    while (offset + 12 <= bytes.length) {
      const size = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0);
      const end = offset + size + 12;
      if (end > bytes.length) throw new Error('Truncated embedded PNG.');
      const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
      offset = end;
      if (type === 'IEND') { ended = true; break; }
    }
    if (!ended) throw new Error('Truncated embedded PNG.');
  } else if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[bytes.length - 2] !== 255 || bytes[bytes.length - 1] !== 217) throw new Error('Invalid embedded JPEG.');
  return { bytes, format };
}
function cleanEmbeddedRaster(value: string, budget: EmbeddedBudget): string {
  const image = embeddedRaster(value, budget);
  if (!image) return value;
  const clean = stripMetadata(image.bytes, image.format);
  if (clean.length === image.bytes.length && clean.every((byte, i) => byte === image.bytes[i])) return value;
  let binary = '';
  for (let i = 0; i < clean.length; i += 0x8000) binary += String.fromCharCode(...clean.subarray(i, i + 0x8000));
  return `data:image/${image.format === 'png' ? 'png' : 'jpeg'};base64,${btoa(binary)}`;
}

function rebuildTag(tk: Tok): string {
  const kept: string[] = [];
  for (const a of tk.attrs!) {
    if (shouldDropAttr(a.name)) continue;
    if (a.value == null) { kept.push(a.name); continue; }
    const quote = a.value.includes('"') ? "'" : '"';
    kept.push(`${a.name}=${quote}${a.value}${quote}`);
  }
  const body = tk.name + (kept.length ? ' ' + kept.join(' ') : '');
  return tk.t === 'self' ? `<${body}/>` : `<${body}>`;
}

function cleanSvgTokens(toks: Tok[]): string {
  const embeddedBudget = { count: 0, bytes: 0 };
  const out: string[] = [];
  const stack: string[] = []; // names of currently-open kept elements
  let dropName: string | null = null, dropDepth = 0;

  for (const tk of toks) {
    if (dropDepth > 0) { // inside a dropped subtree, watch only its nesting
      if (tk.t === 'open' && tk.name === dropName) dropDepth++;
      else if (tk.t === 'close' && tk.name === dropName) dropDepth--;
      continue;
    }
    switch (tk.t) {
      case 'comment':
      case 'doctype':
        break; // drop
      case 'pi':
        if (tk.isXmlDecl) out.push(tk.raw); // keep the xml declaration, drop other PIs
        break;
      case 'cdata':
        out.push(tk.raw);
        break;
      case 'text': {
        const sensitive = stack.length > 0 && SPACE_SENSITIVE.has(stack[stack.length - 1]!);
        if (!sensitive && /^\s*$/.test(tk.raw)) break; // drop insignificant whitespace
        out.push(tk.raw);
        break;
      }
      case 'open':
      case 'self': {
        if (shouldDropElement(tk.name!)) {
          if (tk.t === 'open') { dropName = tk.name!; dropDepth = 1; }
          break;
        }
        const attrs = tk.attrs!.map(a => isHref(a.name) && a.value
          ? { ...a, value: cleanEmbeddedRaster(a.value, embeddedBudget) } : a);
        const embeddedChanged = attrs.some((a, i) => a.value !== tk.attrs![i]!.value);
        const hasDroppable = tk.attrs!.some((a) => shouldDropAttr(a.name));
        out.push(hasDroppable || embeddedChanged ? rebuildTag({ ...tk, attrs }) : tk.raw);
        if (tk.t === 'open') stack.push(tk.name!.toLowerCase());
        break;
      }
      case 'close': {
        for (let k = stack.length - 1; k >= 0; k--) {
          if (stack[k] === tk.name!.toLowerCase()) { stack.length = k; break; }
        }
        out.push(tk.raw);
        break;
      }
    }
  }
  return out.join('');
}

function stripSvg(bytes: Uint8Array): Uint8Array {
  const text = new TextDecoder('utf-8').decode(bytes);
  return new TextEncoder().encode(cleanSvgTokens(tokenize(text)));
}

/**
 * Verify-after-strip post-condition: does `bytes` (a supposedly-cleaned output)
 * still carry any of the metadata that stripMetadata is contracted to remove for
 * `format`? Returns a short human-readable reason, or null when the copy is
 * verifiably clean. Deliberately narrow: it only checks the segments/chunks/
 * nodes stripMetadata itself drops, so it never false-flags things outside this
 * module's remit (e.g. a trailing appended payload past a JPEG's EOI, which is
 * the read-side's concern, not something stripMetadata claims to remove).
 */
export function hasResidualMetadata(bytes: Uint8Array, format: StripFormat): string | null {
  if (isAudio(format)) return audioMetadataResidual(bytes, format);
  if (format === 'jpeg') {
    for (const s of scanJpeg(bytes) ?? []) {
      if (s.sos) break; // reached the scan/entropy data, no metadata beyond here
      if (s.marker === 0xfe) return 'a JPEG comment (COM) segment';
      if (s.marker >= 0xe1 && s.marker <= 0xef) return `a JPEG APP${s.marker - 0xe0} metadata segment`;
    }
    return null;
  }
  if (format === 'png') {
    let p = 8;
    while (p + 8 <= bytes.length) {
      const len = ((bytes[p]! << 24) | (bytes[p + 1]! << 16) | (bytes[p + 2]! << 8) | bytes[p + 3]!) >>> 0;
      const type = String.fromCharCode(bytes[p + 4]!, bytes[p + 5]!, bytes[p + 6]!, bytes[p + 7]!);
      const end = p + 12 + len;
      if (end > bytes.length) break; // mirror stripPng: a truncated chunk is dropped, not kept
      if (PNG_STRIP.has(type)) return `a PNG ${type} chunk`;
      p = end;
      if (type === 'IEND') break;
    }
    return null;
  }
  // SVG: re-tokenize the output and flag anything cleanSvgTokens is meant to drop.
  const text = new TextDecoder('utf-8').decode(bytes);
  const embeddedBudget = { count: 0, bytes: 0 };
  for (const tk of tokenize(text)) {
    if (tk.t === 'comment') return 'an XML comment';
    if (tk.t === 'doctype') return 'a DOCTYPE declaration';
    if (tk.t === 'pi' && !tk.isXmlDecl) return 'a processing instruction';
    if (tk.t === 'open' || tk.t === 'self') {
      if (shouldDropElement(tk.name!)) return `an editor-private <${tk.name}> element`;
      for (const a of tk.attrs!) if (shouldDropAttr(a.name)) return `an editor-private ${a.name} attribute`;
      for (const a of tk.attrs!) if (isHref(a.name) && a.value) {
        const image = embeddedRaster(a.value, embeddedBudget);
        if (image) { const residual = hasResidualMetadata(image.bytes, image.format); if (residual) return `embedded ${residual}`; }
      }
    }
  }
  return null;
}

/**
 * Produce a lossless clean copy of `bytes` for a supported raster, vector or audio
 * format. The image content (pixels or paint commands) or audio data is preserved
 * byte-for-byte; only metadata (EXIF/XMP/ICC/IPTC/comments/editor cruft, audio
 * tags and Content Credentials) is removed. PDF is not handled here: clean it via
 * the shell's `host.pdf.strip()`. Audio formats are handled by stripAudioMetadata
 * (strip-audio.ts).
 *
 * ONE deliberate exception to "image content preserved": a multi-picture JPEG
 * (HDR gain map, MPO) loses every image after the primary along with the MPF
 * index that declared them, because keeping orphaned images behind a deleted
 * index is worse than either alternative. The primary's scan data is still
 * byte-identical. See the module header for the full rationale.
 *
 * Fails LOUD, never open: this is a privacy control, so rather than swallow an
 * internal error and hand back the un-stripped original (which a caller would
 * then offer as a "clean" download), any exception propagates and any residual
 * metadata in the output throws. A file with genuinely nothing to remove (or one
 * this module can't confidently parse) verifies clean and is returned untouched.
 */
export function stripMetadata(bytes: Uint8Array, format: StripFormat): Uint8Array {
  // Audio has its own verify-after-strip, which also checks the audio bytes are unchanged.
  if (isAudio(format)) return stripAudioMetadata(bytes, format);
  let out: Uint8Array;
  if (format === 'jpeg') out = stripJpeg(bytes);
  else if (format === 'png') out = stripPng(bytes);
  else if (format === 'svg') out = stripSvg(bytes);
  else return bytes; // unknown format, nothing this module can strip

  const residual = hasResidualMetadata(out, format);
  if (residual) throw new Error(`stripMetadata(${format}): clean copy still contains ${residual}`);
  return out;
}
