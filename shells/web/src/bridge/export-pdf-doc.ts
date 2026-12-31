// SPDX-License-Identifier: MPL-2.0
/**
 * The PDF drawing surface the vector walkers paint into, written on pdf-lib.
 *
 * The walkers in export.ts and the helpers in export-pdf-vector.ts emit page
 * content one operator at a time: set a colour, add a path, fill it, place an
 * image, draw a run of text. That drawing API used to come from a second PDF
 * library; this module provides it over pdf-lib, which the shell already loads
 * for print marks, page boxes, PDF/X finishing and AES-256 encryption. One
 * library, one document model.
 *
 * Coordinates are POINTS with the origin at the top-left of the page and y
 * growing downward, which is the space every caller already works in. The page
 * content stream opens with the change-of-basis matrix that maps it to PDF's own
 * bottom-left space, so a caller's rotation or matrix transform composes in the
 * space it was computed in. Images and text carry their own local flip, so they
 * are not drawn mirrored.
 *
 * Colour operators are written at two decimals, and a neutral triple collapses to
 * the DeviceGray form, because the CMYK export pass rewrites `rg`/`RG` operator
 * text and its palette keys are quantised to match (engine cmykKey).
 *
 * What runs when: a caller's drawing call is synchronous string building plus a
 * resource name reserved up front. The bytes for images, embedded fonts and
 * gradients are built once at output() time.
 */
import { canEmbedPdfSubset } from './pdf-font-policy.ts';
import { parseSfnt, subsetSfnt, type SfntFont } from './export-pdf-sfnt.ts';
import { encryptPdfRc4 } from './export-pdf-rc4.ts';
// Types only, so pdf-lib stays a lazy runtime import (createPdfDoc below).
import type { PDFContext, PDFDocument, PDFFont, PDFPage, PDFRef } from 'pdf-lib';

/** The pdf-lib module itself, as the lazy import hands it over. */
type PdfLib = typeof import('pdf-lib');

/** One page's resource dictionary in the plain-object form `ctx.obj()` accepts:
 *  the ProcSet name list, plus a per-category map of resource name to object. */
type PdfResources = Record<string, string[] | Record<string, PDFRef>>;

export interface PdfDocOptions {
  /** Optional host subsetter; glyph IDs must be retained for Identity-H content. */
  fontSubset?: (font: Uint8Array, glyphs: readonly number[]) => Promise<Uint8Array>;
  /** Page size in points, [width, height]. */
  format?: [number, number];
  orientation?: 'portrait' | 'landscape';
  /** Standard (40-bit RC4) lock applied to the finished bytes. */
  encryption?: { userPassword: string; ownerPassword?: string; userPermissions?: string[] } | null;
}

export interface PdfMetaProperties {
  creator?: string;
  author?: string;
  title?: string;
  subject?: string;
  keywords?: string;
}

/** A 2-D affine in PDF operator order. */
export class PdfMatrix {
  a: number; b: number; c: number; d: number; e: number; f: number;
  constructor(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f;
  }
  toString(): string {
    return [this.a, this.b, this.c, this.d, this.e, this.f].map(num).join(' ');
  }
}

/** PDF blend modes by their CSS mix-blend-mode names. plus-lighter and plus-darker have none. */
export const PDF_BLEND_MODES: Record<string, string> = {
  normal: 'Normal', multiply: 'Multiply', screen: 'Screen', overlay: 'Overlay', darken: 'Darken',
  lighten: 'Lighten', 'color-dodge': 'ColorDodge', 'color-burn': 'ColorBurn', 'hard-light': 'HardLight',
  'soft-light': 'SoftLight', difference: 'Difference', exclusion: 'Exclusion', hue: 'Hue',
  saturation: 'Saturation', color: 'Color', luminosity: 'Luminosity',
};

/** Fill and stroke alpha and a blend mode, the graphics-state entries the walkers set. */
export class PdfGState {
  opacity: number;
  strokeOpacity: number;
  /** A PDF blend mode name such as HardLight; Normal when absent. */
  blend: string | null;
  constructor(opts: { opacity?: number; 'stroke-opacity'?: number; blend?: string | null } = {}) {
    this.opacity = opts.opacity ?? 1;
    this.strokeOpacity = opts['stroke-opacity'] ?? this.opacity;
    this.blend = opts.blend ?? null;
  }
}

/**
 * An axial or radial gradient, painted with the `sh` operator. Colours are 0 to 255
 * per channel: three for DeviceRGB, one for DeviceGray, which is how a gradient's stop
 * opacities travel as the luminosity of a soft mask.
 */
export class PdfShadingPattern {
  type: 'axial' | 'radial';
  coords: number[];
  colors: { offset: number; color: number[] }[];
  space: 'DeviceRGB' | 'DeviceGray';
  constructor(type: 'axial' | 'radial', coords: number[], colors: { offset: number; color: number[] }[], space: 'DeviceRGB' | 'DeviceGray' = 'DeviceRGB') {
    this.type = type;
    this.coords = coords;
    this.colors = colors;
    this.space = space;
  }
}

/**
 * A gradient fill: the shading's key, the matrix from gradient space to the current
 * user space and optionally the key of a DeviceGray shading of the stop opacities.
 */
export interface ShadingFill { key: string; matrix?: PdfMatrix; alpha?: string }

type Style = 'S' | 'D' | 'F' | 'DF' | 'FD' | 'f' | 'f*' | 'B' | 'B*' | 'n' | null | undefined;

/** Where operators and resource uses go: a page, or a form XObject being recorded. */
interface Sink {
  ops: string[];
  fonts: Set<string>;
  images: Set<string>;
  shadings: Set<string>;
  gstates: Set<string>;
  forms: Set<string>;
  patterns: Set<string>;
  /** The fill alpha in force, and the values q has saved. A group starts at 1. */
  alpha: number;
  /** The transform in force from user space to this stream's own space, as a b c d e f. */
  ctm: number[];
  /** From this stream's own space to the page's: identity for a page, where a group is drawn for a group. */
  toPage: number[];
  saved: { alpha: number; ctm: number[] }[];
}

interface PageState extends Sink {
  page: PDFPage;
  w: number;
  h: number;
  structItems: Array<{ tag: 'P' | 'Figure'; mcid: number; alt?: string }>;
  artifactOpen: boolean;
}

/**
 * A form XObject: a transparency group a translucent SVG group is painted through, or
 * the luminosity group of a soft mask. `bbox` is in the space the form was drawn in.
 */
interface FormEntry { name: string; sink: Sink; bbox: number[]; space: 'DeviceRGB' | 'DeviceGray'; matrix?: number[] }

const IDENTITY = [1, 0, 0, 1, 0, 0];
const newSink = (ctm: number[] = IDENTITY, toPage: number[] = IDENTITY): Sink => ({
  ops: [], fonts: new Set(), images: new Set(), shadings: new Set(), gstates: new Set(), forms: new Set(), patterns: new Set(),
  alpha: 1, ctm, toPage, saved: [],
});

/** Matrix product in the a b c d e f order: `n` applies first, then `m`. */
function matMul(m: number[], n: number[]): number[] {
  return [
    m[0]! * n[0]! + m[2]! * n[1]!, m[1]! * n[0]! + m[3]! * n[1]!,
    m[0]! * n[2]! + m[2]! * n[3]!, m[1]! * n[2]! + m[3]! * n[3]!,
    m[0]! * n[4]! + m[2]! * n[5]! + m[4]!, m[1]! * n[4]! + m[3]! * n[5]! + m[5]!,
  ];
}

function matInvert(m: number[]): number[] | null {
  const det = m[0]! * m[3]! - m[1]! * m[2]!;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  return [m[3]! / det, -m[1]! / det, -m[2]! / det, m[0]! / det, (m[2]! * m[5]! - m[3]! * m[4]!) / det, (m[1]! * m[4]! - m[0]! * m[5]!) / det];
}

/** One box cut to another, kept at least a point wide so a form is never empty. */
function clipBox(b: number[], to: number[]): number[] {
  const x0 = Math.max(b[0]!, to[0]!), y0 = Math.max(b[1]!, to[1]!);
  return [x0, y0, Math.max(x0 + 1, Math.min(b[2]!, to[2]!)), Math.max(y0 + 1, Math.min(b[3]!, to[3]!))];
}

/** A box's four corners through a matrix, boxed again, as [x0, y0, x1, y1]. */
function boxThrough(m: number[], b: number[]): number[] {
  const pts = [[b[0]!, b[1]!], [b[2]!, b[1]!], [b[0]!, b[3]!], [b[2]!, b[3]!]].map(([x, y]) => [m[0]! * x! + m[2]! * y! + m[4]!, m[1]! * x! + m[3]! * y! + m[5]!]);
  const xs = pts.map(p => p[0]!), ys = pts.map(p => p[1]!);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** The extent of buffered path operators, padded by a point, for a mask form's bounding box. */
function pathOpsBox(ops: readonly string[]): number[] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number): void => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const op of ops) {
    const parts = op.trim().split(/\s+/);
    const name = parts.pop();
    const v = parts.map(Number);
    if (name === 're') { add(v[0]!, v[1]!); add(v[0]! + v[2]!, v[1]! + v[3]!); continue; }
    for (let i = 0; i + 1 < v.length; i += 2) add(v[i]!, v[i + 1]!);
  }
  return Number.isFinite(x0) ? [x0 - 1, y0 - 1, x1 + 1, y1 + 1] : [0, 0, 0, 0];
}

interface FontEntry {
  key: string;
  /** Resource name, e.g. F1. */
  name: string;
  /** The parsed face for an embedded font, null for a base-14 one. */
  sfnt: SfntFont | null;
  /** Which base-14 face this is, for the handle built on first use. */
  standard: string;
  /** pdf-lib's own font handle, built lazily so an unused font is never written. */
  std: PDFFont | null;
  /** Glyph ids drawn, which is what the subset keeps. */
  gids: Set<number>;
  toUnicode: Map<number, number>;
}

interface ImageEntry { name: string; src: string }
interface ShadingEntry { name: string; pattern: PdfShadingPattern }
/** Fill and stroke alpha, or a soft mask whose luminosity group is the form `mask`. */
interface GStateEntry { name: string; gs?: PdfGState; mask?: string }
/** A shading pattern: the shading and the matrix from its space to the space of the stream that paints with the pattern. */
type PatternEntry = { name: string; matrix: number[] } & (
  { shading: string } | { tile: string; width: number; height: number }
);

/** Up to four decimals, never exponent notation (which PDF does not accept). */
function num(v: number): string {
  return fixed(v, 4);
}

function fixed(v: number, places: number): string {
  if (!Number.isFinite(v)) return '0';
  const s = v.toFixed(places);
  const trimmed = s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  return trimmed === '' || trimmed === '-' || trimmed === '-0' ? '0' : trimmed;
}

/**
 * A matrix entry with the precision a change of space needs. A soft mask is restated
 * in page points through a form Matrix that is the inverse of the page transform, so at
 * 300 points per user unit an entry is about 0.00333; four places would write 0.0033
 * and move a mask edge by several pixels.
 */
const fine = (v: number): string => fixed(v, 10);

/** Two decimals with trailing zeros dropped, the colour-operator form. */
function f2(v: number): string {
  return v.toFixed(2).replace(/0+$/, '');
}

function colorOp(r: number, g: number, b: number, stroke: boolean): string {
  const letters = stroke ? ['G', 'RG'] : ['g', 'rg'];
  if (r === g && g === b) return `${f2(r / 255)} ${letters[0]}`;
  return `${f2(r / 255)} ${f2(g / 255)} ${f2(b / 255)} ${letters[1]}`;
}

function hexColor(r: number, g: number, b: number): string {
  const h = (v: number): string => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

function parseHexColor(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return [0, 0, 0];
  const v = parseInt(m[1]!, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

const LINE_CAPS: Record<string, number> = { butt: 0, round: 1, square: 2, projecting: 2 };
const LINE_JOINS: Record<string, number> = { miter: 0, round: 1, bevel: 2, arcs: 0, 'miter-clip': 0 };

/** Bezier offset for a quarter arc, the constant the previous writer used. */
const ARC_K = (4 / 3) * (Math.SQRT2 - 1);

/** Decode a data: URL, or fetch a remote URL, to bytes. */
async function bytesForSource(src: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  try {
    const m = /^data:([^;,]*)(;base64)?,([\s\S]*)$/i.exec(src);
    if (m) {
      const mime = (m[1] || '').toLowerCase();
      if (m[2]) return { bytes: base64Bytes(m[3]!), mime };
      return { bytes: new TextEncoder().encode(decodeURIComponent(m[3]!)), mime };
    }
    const resp = await fetch(src);
    if (!resp.ok) return null;
    const buf = new Uint8Array(await resp.arrayBuffer());
    return { bytes: buf, mime: (resp.headers.get('content-type') || '').split(';')[0]!.toLowerCase() };
  } catch { return null; }
}

function base64Bytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** A 1x1 fully transparent PNG, stood in for an image that would not decode. */
const BLANK_PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0b, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

/**
 * One PDF document being written. Build it with createPdfDoc(), draw into it,
 * then await output('blob').
 */
export class PdfDoc {
  // Constructors the drawing helpers reach for through the document handle.
  readonly Matrix = PdfMatrix;
  readonly GState = PdfGState;
  readonly ShadingPattern = PdfShadingPattern;

  private fillOp = '0 g';
  private drawOp = '0 G';
  private pages: PageState[] = [];
  private current!: PageState;
  /** Where the next operator goes: the current page, or the form being recorded. */
  private sink!: Sink;
  private sinkStack: Sink[] = [];
  private fonts = new Map<string, FontEntry>();
  private images = new Map<string, ImageEntry>();
  private shadings = new Map<string, ShadingEntry>();
  private gstates = new Map<string, GStateEntry>();
  private forms = new Map<string, FormEntry>();
  private patterns = new Map<string, PatternEntry>();
  /** The gradient text is filled with until cleared, instead of the text colour. */
  private textFill: ShadingFill | null = null;
  private vfs = new Map<string, Uint8Array>();
  private activeFont: FontEntry;
  private fontSize = 16;
  private textColor = '#000000';
  private meta: PdfMetaProperties = {};
  private encryption: PdfDocOptions['encryption'];
  private fontSubset: PdfDocOptions['fontSubset'];
  private warnings: string[] = [];
  private built: Promise<Uint8Array> | null = null;

  private lib: PdfLib;
  private doc: PDFDocument;

  constructor(lib: PdfLib, doc: PDFDocument, opts: PdfDocOptions = {}) {
    this.lib = lib;
    this.doc = doc;
    this.encryption = opts.encryption ?? null;
    this.fontSubset = opts.fontSubset;
    this.activeFont = this.standardFont('helvetica', 'normal');
    const [w, h] = normaliseFormat(opts.format ?? [595.28, 841.89], opts.orientation);
    this.newPage(w, h);
  }

  // ── page + stream plumbing ──────────────────────────────────────────────────

  private newPage(w: number, h: number): void {
    if (this.current?.artifactOpen) {
      this.current.ops.push('EMC');
      this.current.artifactOpen = false;
    }
    this.current = { page: this.doc.addPage([w, h]), w, h, structItems: [], artifactOpen: false, ...newSink([1, 0, 0, -1, 0, h]) };
    this.sink = this.current;
    this.sinkStack.length = 0;
    this.pages.push(this.current);
    // Change of basis: the rest of this stream is written top-left, y-down.
    this.out(`1 0 0 -1 0 ${num(h)} cm`);
    this.out(this.fillOp);
    this.out(this.drawOp);
    if (this.tagging) {
      this.out('/Artifact BMC');
      this.current.artifactOpen = true;
    }
  }

  addPage(format?: [number, number], orientation?: 'portrait' | 'landscape'): this {
    // A path left open on the previous page (drawn, never painted) is written there,
    // never carried across to the new page's stream.
    if (this.pathOps.length) this.flushPath();
    const [w, h] = normaliseFormat(format ?? [this.current.w, this.current.h], orientation);
    this.newPage(w, h);
    return this;
  }

  private out(op: string): void {
    this.sink.ops.push(op);
  }

  /** The current page's size in points. */
  pageSize(): { w: number; h: number } {
    return { w: this.current.w, h: this.current.h };
  }

  /**
   * A soft mask's luminosity group, recorded in the current user space, restated in
   * page points with its box at the origin, through the form Matrix. Every viewer draws
   * the two the same, but Quartz (macOS Preview) sizes a mask from its box in the
   * form's own units, so a mask written in small user units, such as a large viewBox
   * scaled down, came out cut to a corner of itself there, and inside a group the
   * mask has to be in page points for Quartz to place it at all. The box is cut to the
   * page, which is all a mask can show.
   */
  private maskInPagePoints(sink: Sink, bbox: number[]): { sink: Sink; bbox: number[]; matrix?: number[] } {
    const toPage = matMul(this.sink.toPage, this.sink.ctm);
    const inverse = matInvert(toPage);
    if (!inverse) return { sink, bbox };
    const [x0, y0, x1, y1] = clipBox(boxThrough(toPage, bbox), [-1, -1, this.current.w + 1, this.current.h + 1]);
    return {
      sink: { ...sink, ops: [`${matMul([1, 0, 0, 1, -x0!, -y0!], toPage).map(fine).join(' ')} cm`, ...sink.ops] },
      bbox: [0, 0, x1! - x0!, y1! - y0!],
      matrix: matMul(inverse, [1, 0, 0, 1, x0!, y0!]),
    };
  }

  // ── transparency groups ─────────────────────────────────────────────────────

  /**
   * Record what follows into a form XObject instead of the page, until endGroup().
   * A translucent group with several children has to be composited as one picture
   * and then faded; fading each child on its own lets the ones underneath show
   * through where they overlap. Groups nest.
   */
  beginGroup(): this {
    this.flushPath();
    const parent = this.sink;
    this.sinkStack.push(parent);
    this.sink = newSink(IDENTITY, matMul(parent.toPage, parent.ctm));
    return this;
  }

  /**
   * Close the group begun last. `bbox` is its extent in the space it was drawn in. A
   * DeviceGray group is one meant as a soft mask, whose luminosity is the coverage.
   */
  endGroup(bbox: number[], space: 'DeviceRGB' | 'DeviceGray' = 'DeviceRGB'): string {
    this.flushPath();
    const sink = this.sink;
    this.sink = this.sinkStack.pop() ?? this.current;
    const key = `fm${this.forms.size + 1}`;
    const form = space === 'DeviceGray' ? this.maskInPagePoints(sink, bbox) : { sink, bbox };
    this.forms.set(key, { name: `Fm${this.forms.size + 1}`, space, ...form });
    return key;
  }

  /**
   * Paint a recorded group, faded as a whole by `alpha`, blended with what is beneath by
   * `blend` (a PDF blend mode name) and, when `mask` is the key of a DeviceGray group,
   * shown only where that group is light.
   */
  paintGroup(key: string, alpha = 1, mask?: string, blend?: string | null): this {
    const form = this.forms.get(key);
    if (!form) return this;
    this.sink.forms.add(key);
    this.saveGraphicsState();
    const mode = blend && blend !== 'Normal' ? blend : null;
    if (alpha < 1 || mode) this.setGState(new PdfGState({ opacity: alpha, 'stroke-opacity': alpha, blend: mode }));
    if (mask && this.forms.has(mask)) this.useMask(mask);
    this.out(`/${form.name} Do`);
    this.restoreGraphicsState();
    return this;
  }

  /** Set a soft mask whose luminosity group is the form `mask`, in the current space. */
  private useMask(mask: string): void {
    const gsKey = `mask:${mask}`;
    if (!this.gstates.has(gsKey)) this.gstates.set(gsKey, { name: `GM${this.gstates.size + 1}`, mask });
    this.sink.gstates.add(gsKey);
    this.out(`/${this.gstates.get(gsKey)!.name} gs`);
  }

  // ── colour and line state ───────────────────────────────────────────────────

  setFillColor(r: number, g: number, b: number): this {
    this.fillOp = colorOp(r, g, b, false);
    this.out(this.fillOp);
    return this;
  }

  setDrawColor(r: number, g: number, b: number): this {
    this.drawOp = colorOp(r, g, b, true);
    this.out(this.drawOp);
    return this;
  }

  setTextColor(r: number | string, g?: number, b?: number): this {
    const rgb = typeof r === 'string' ? parseHexColor(r) : ([r, g ?? 0, b ?? 0] as [number, number, number]);
    this.textColor = hexColor(rgb[0], rgb[1], rgb[2]);
    return this;
  }

  getTextColor(): string {
    return this.textColor;
  }

  setLineWidth(w: number): this {
    this.out(`${num(w)} w`);
    return this;
  }

  setLineCap(style: string | number): this {
    this.out(`${typeof style === 'number' ? style : LINE_CAPS[style] ?? 0} J`);
    return this;
  }

  setLineJoin(style: string | number): this {
    this.out(`${typeof style === 'number' ? style : LINE_JOINS[style] ?? 0} j`);
    return this;
  }

  setLineMiterLimit(limit: number): this {
    this.out(`${num(limit)} M`);
    return this;
  }

  setLineDashPattern(pattern: number[], phase = 0): this {
    const dashes = (pattern ?? []).filter(v => Number.isFinite(v)).map(num).join(' ');
    this.out(`[${dashes}] ${num(phase)} d`);
    return this;
  }

  saveGraphicsState(): this {
    this.sink.saved.push({ alpha: this.sink.alpha, ctm: this.sink.ctm });
    this.out('q');
    return this;
  }

  restoreGraphicsState(): this {
    const prior = this.sink.saved.pop();
    this.sink.alpha = prior?.alpha ?? 1;
    this.sink.ctm = prior?.ctm ?? this.sink.ctm;
    this.out('Q');
    return this;
  }

  /**
   * The fill alpha a gs operator would replace here. PDF sets alpha rather than
   * multiplying, so a painter that sets its own inside an element the walker has
   * faded multiplies by this value.
   */
  currentAlpha(): number {
    return this.sink.alpha;
  }

  setGState(gs: PdfGState): this {
    const key = `${gs.opacity}:${gs.strokeOpacity}:${gs.blend ?? ''}`;
    let entry = this.gstates.get(key);
    if (!entry) {
      entry = { name: `GA${this.gstates.size + 1}`, gs };
      this.gstates.set(key, entry);
    }
    this.sink.gstates.add(key);
    this.sink.alpha = gs.opacity;
    this.out(`/${entry.name} gs`);
    return this;
  }

  setCurrentTransformationMatrix(m: PdfMatrix): this {
    this.out(`${m.toString()} cm`);
    this.sink.ctm = matMul(this.sink.ctm, [m.a, m.b, m.c, m.d, m.e, m.f]);
    return this;
  }

  /**
   * Fill the text that follows with a gradient instead of the text colour, until cleared
   * with null. The text stays live: it is set with its font as before, and the gradient
   * is a shading pattern in the Pattern colour space. Stop opacities, when the fill
   * carries them, fade the glyphs through a soft mask of the same text.
   */
  setTextFill(fill: ShadingFill | null): this {
    this.textFill = fill && this.shadings.get(fill.key)?.pattern.colors.length ? fill : null;
    return this;
  }

  /** The pattern for a shading drawn in the current user space, numbered once per placement. */
  private patternFor(fill: ShadingFill): string {
    const local = fill.matrix ? [fill.matrix.a, fill.matrix.b, fill.matrix.c, fill.matrix.d, fill.matrix.e, fill.matrix.f] : IDENTITY;
    const matrix = matMul(this.sink.ctm, local);
    const key = `${fill.key}:${matrix.map(num).join(' ')}`;
    if (!this.patterns.has(key)) this.patterns.set(key, { name: `P${this.patterns.size + 1}`, shading: fill.key, matrix });
    this.sink.patterns.add(key);
    return this.patterns.get(key)!.name;
  }

  /** Fill the pending path with a coloured tiling pattern in the current user space. */
  fillTile(tile: string, width: number, height: number, placement: PdfMatrix, evenOdd: boolean): void {
    const matrix = matMul(this.sink.ctm, [placement.a, placement.b, placement.c, placement.d, placement.e, placement.f]);
    const key = [tile, width, height, ...matrix].join(':');
    const entry = this.patterns.get(key) ?? { name: `P${this.patterns.size + 1}`, tile, width, height, matrix };
    this.patterns.set(key, entry);
    this.sink.patterns.add(key);
    this.out('q');
    this.out(`/Pattern cs /${entry.name} scn`);
    this.flushPath();
    this.out(evenOdd ? 'f* Q' : 'f Q');
  }

  /**
   * Kept so callers written against the older library keep working. The page is
   * always in the top-left space that mode used to switch on, so the body runs
   * unchanged.
   */
  advancedAPI(body?: (doc: this) => void): this {
    body?.(this);
    return this;
  }

  isAdvancedAPI(): boolean {
    return true;
  }

  // ── paths ───────────────────────────────────────────────────────────────────

  private putStyle(style: Style): void {
    if (style === null) return;                    // path only, the caller paints later
    this.flushPath();
    const op = style === undefined || style === 'D' || style === 'S' ? 'S'
      : style === 'F' ? 'f'
      : style === 'FD' || style === 'DF' ? 'B'
      : style;
    this.out(op);
  }

  // Path construction is buffered until the operator that ends the path object (S, f,
  // B, W n, ...). PDF forbids a general graphics operator such as `q` inside a path
  // object, and a gradient fill needs its `q` BEFORE the path so the clip it sets is
  // undone by the matching `Q`. Buffering lets paint() emit q, path, W n, cm, sh, Q in
  // that order even though the caller drew the path first.
  private pathOps: string[] = [];
  private seg(op: string): void { this.pathOps.push(op); }
  private flushPath(): void {
    for (const op of this.pathOps) this.out(op);
    this.pathOps.length = 0;
  }

  moveTo(x: number, y: number): this { this.seg(`${num(x)} ${num(y)} m`); return this; }
  lineTo(x: number, y: number): this { this.seg(`${num(x)} ${num(y)} l`); return this; }
  curveTo(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): this {
    this.seg(`${num(x1)} ${num(y1)} ${num(x2)} ${num(y2)} ${num(x3)} ${num(y3)} c`);
    return this;
  }
  close(): this { this.seg('h'); return this; }
  clip(rule?: string): this { this.flushPath(); this.out(rule === 'evenodd' ? 'W*' : 'W'); return this; }
  clipEvenOdd(): this { return this.clip('evenodd'); }
  discardPath(): this { this.flushPath(); this.out('n'); return this; }
  stroke(): this { this.flushPath(); this.out('S'); return this; }
  fill(pattern?: ShadingFill): this { return this.paint('f', pattern); }
  fillEvenOdd(pattern?: ShadingFill): this { return this.paint('f*', pattern); }
  fillStroke(pattern?: ShadingFill): this { return this.paint('B', pattern); }

  private paint(op: string, pattern?: ShadingFill): this {
    const entry = pattern && typeof pattern === 'object' ? this.shadings.get(pattern.key) : undefined;
    // No entry, or a gradient with no stops (buildShading would return null and the
    // stream would name a resource the page never carries): paint the plain fill.
    if (!entry?.pattern.colors.length) { this.flushPath(); this.out(op); return this; }
    this.sink.shadings.add(pattern!.key);
    const clipOp = op === 'f*' ? 'W* n' : 'W n';
    const matrix = `${(pattern!.matrix ?? new PdfMatrix(1, 0, 0, 1, 0, 0)).toString()} cm`;
    // q first, then the path, so the clip the path sets is undone by the matching Q.
    this.out('q');
    const alpha = pattern!.alpha ? this.shadings.get(pattern!.alpha) : undefined;
    if (alpha?.pattern.colors.length) {
      // Stop opacities have no place in a shading's colour function, so they travel as
      // a soft mask: a luminosity group painting the same path with a grey shading of
      // the alphas. It is drawn in the space this graphics state is set in, which is
      // why it repeats the path and the gradient matrix exactly.
      const mask = newSink();
      mask.ops.push(...this.pathOps, clipOp, matrix, `/${alpha.name} sh`);
      mask.shadings.add(pattern!.alpha!);
      const form = `fm${this.forms.size + 1}`;
      this.forms.set(form, { name: `Fm${this.forms.size + 1}`, space: 'DeviceGray', ...this.maskInPagePoints(mask, pathOpsBox(this.pathOps)) });
      this.useMask(form);
    }
    this.flushPath();
    this.out(clipOp);
    this.out(matrix);
    this.out(`/${entry.name} sh`);
    this.out('Q');
    return this;
  }

  rect(x: number, y: number, w: number, h: number, style?: Style): this {
    this.seg(`${num(x)} ${num(y)} ${num(w)} ${num(h)} re`);
    this.putStyle(style);
    return this;
  }

  roundedRect(x: number, y: number, w: number, h: number, rx: number, ry: number, style?: Style): this {
    const cx = Math.min(rx, w * 0.5);
    const cy = Math.min(ry, h * 0.5);
    const kx = cx * ARC_K;
    const ky = cy * ARC_K;
    this.moveTo(x + cx, y);
    this.lineTo(x + w - cx, y);
    this.curveTo(x + w - cx + kx, y, x + w, y + cy - ky, x + w, y + cy);
    this.lineTo(x + w, y + h - cy);
    this.curveTo(x + w, y + h - cy + ky, x + w - cx + kx, y + h, x + w - cx, y + h);
    this.lineTo(x + cx, y + h);
    this.curveTo(x + cx - kx, y + h, x, y + h - cy + ky, x, y + h - cy);
    this.lineTo(x, y + cy);
    this.curveTo(x, y + cy - ky, x + cx - kx, y, x + cx, y);
    this.close();
    this.putStyle(style);
    return this;
  }

  ellipse(x: number, y: number, rx: number, ry: number, style?: Style): this {
    const lx = ARC_K * rx;
    const ly = ARC_K * ry;
    this.moveTo(x + rx, y);
    this.curveTo(x + rx, y - ly, x + lx, y - ry, x, y - ry);
    this.curveTo(x - lx, y - ry, x - rx, y - ly, x - rx, y);
    this.curveTo(x - rx, y + ly, x - lx, y + ry, x, y + ry);
    this.curveTo(x + lx, y + ry, x + rx, y + ly, x + rx, y);
    this.putStyle(style);
    return this;
  }

  circle(x: number, y: number, r: number, style?: Style): this {
    return this.ellipse(x, y, r, r, style);
  }

  line(x1: number, y1: number, x2: number, y2: number, style?: Style): this {
    this.moveTo(x1, y1);
    this.lineTo(x2, y2);
    this.putStyle(style ?? 'S');
    return this;
  }

  // ── gradients ───────────────────────────────────────────────────────────────

  addShadingPattern(key: string, pattern: PdfShadingPattern): this {
    if (!this.shadings.has(key)) this.shadings.set(key, { name: `Sh${this.shadings.size + 1}`, pattern });
    return this;
  }

  // ── images ──────────────────────────────────────────────────────────────────

  /**
   * Place an already-encoded image. PNG and JPEG go in as they are; the callers
   * convert every other format to PNG before they reach this point, so anything
   * else is reported and left blank rather than breaking the page.
   */
  addImage(src: string, _format: string, x: number, y: number, w: number, h: number): this {
    if (!src || !(w > 0) || !(h > 0)) return this;
    let entry = this.images.get(src);
    if (!entry) {
      entry = { name: `I${this.images.size + 1}`, src };
      this.images.set(src, entry);
    }
    this.sink.images.add(src);
    // The image's own unit square is y-up, so its placement matrix flips back.
    this.out('q');
    this.out(`${num(w)} 0 0 ${num(-h)} ${num(x)} ${num(y + h)} cm`);
    this.out(`/${entry.name} Do`);
    this.out('Q');
    return this;
  }

  // ── fonts and text ──────────────────────────────────────────────────────────

  addFileToVFS(file: string, base64: string): this {
    try { this.vfs.set(file, base64Bytes(base64)); }
    catch { /* an unreadable file simply never registers */ }
    return this;
  }

  /** Register a font file already added to the VFS under a family + style key. */
  addFont(file: string, name: string, style: string): this {
    const key = fontKey(name, style);
    if (this.fonts.has(key)) return this;
    const bytes = this.vfs.get(file);
    const sfnt = bytes ? parseSfnt(bytes) : null;
    if (!sfnt) {
      this.warnings.push(`pdf: ${file} is not a TrueType file this writer can embed - the run falls back to a base font`);
      return this;
    }
    this.fonts.set(key, {
      key, name: `F${this.fonts.size + 1}`, sfnt, standard: '', std: null,
      gids: new Set(), toUnicode: new Map(),
    });
    return this;
  }

  setFont(name: string, style = 'normal'): this {
    this.activeFont = this.fonts.get(fontKey(name, style)) ?? this.standardFont(name, style);
    return this;
  }

  setFontSize(size: number): this {
    this.fontSize = size;
    return this;
  }

  /** Whether the current text font has a program in this PDF. */
  textFontIsEmbedded(): boolean { return this.activeFont.sfnt !== null; }

  getFontSize(): number {
    return this.fontSize;
  }

  private standardFont(name: string, style: string): FontEntry {
    const standard = standardFontName(name, style);
    const key = fontKey('@base14', standard);
    let entry = this.fonts.get(key);
    if (!entry) {
      entry = {
        key, name: `F${this.fonts.size + 1}`, sfnt: null, standard, std: null,
        gids: new Set(), toUnicode: new Map(),
      };
      this.fonts.set(key, entry);
    }
    return entry;
  }

  /** pdf-lib's handle for a base-14 face, built the first time a run needs it. */
  private base14(font: FontEntry): PDFFont {
    if (!font.std) {
      const { StandardFonts } = this.lib;
      const named = StandardFonts[font.standard as keyof typeof StandardFonts];
      font.std = this.doc.embedStandardFont(named ?? StandardFonts.Helvetica);
    }
    return font.std;
  }

  /** Width of a string at the current font size, in points. */
  getTextWidth(text: string): number {
    return this.widthOf(String(text ?? ''), this.activeFont, this.fontSize);
  }

  private widthOf(text: string, font: FontEntry, size: number): number {
    if (font.sfnt) {
      let units = 0;
      for (const ch of text) units += font.sfnt.advance(font.sfnt.gidFor(ch.codePointAt(0)!));
      return (units / font.sfnt.unitsPerEm) * size;
    }
    const std = this.base14(font);
    try { return std.widthOfTextAtSize(text, size); }
    catch { return std.widthOfTextAtSize(toWinAnsi(text), size); }
  }

  /**
   * Set a string at x, y (the baseline). `render` picks the text render mode: 'fill' (the
   * default) paints the glyphs; 'invisible' (mode 3) paints nothing and keeps the words
   * searchable and copyable; 'clip' (mode 7) adds the glyphs to the clip for what is
   * painted next. A clip outlives the call, so the caller brackets it with
   * saveGraphicsState and restoreGraphicsState. `spacing` is CSS letter-spacing in page
   * units, added after every character.
   */
  text(text: string, x: number, y: number, opts: { align?: string; baseline?: string; render?: 'fill' | 'invisible' | 'clip'; spacing?: number } = {}): this {
    if (text == null) return this;
    const font = this.activeFont;
    const lines = String(text).split('\n');
    const rgb = parseHexColor(this.textColor);
    const lead = this.fontSize * 1.15;
    const spacing = Number.isFinite(opts.spacing) ? opts.spacing! : 0;
    this.sink.fonts.add(font.key);
    const show: string[] = [];
    let left = Infinity, right = -Infinity;
    lines.forEach((line, i) => {
      if (!line) return;
      const w = this.widthOf(line, font, this.fontSize) + (spacing ? spacing * [...line].length : 0);
      const align = opts.align ?? 'left';
      const lx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
      left = Math.min(left, lx);
      right = Math.max(right, lx + w);
      // The text matrix carries its own y flip, so glyphs sit upright inside the
      // page's top-left change of basis. y is the baseline.
      show.push(`1 0 0 -1 ${num(lx)} ${num(y + i * lead)} Tm`, `${this.encodeText(line, font)} Tj`);
    });
    const size = `/${font.name} ${num(this.fontSize)} Tf${spacing ? ` ${num(spacing)} Tc` : ''}`;
    if (opts.render === 'clip' || opts.render === 'invisible') {
      // No q around a clip, which has to last until the caller's own Q.
      if (opts.render === 'invisible') this.out('q');
      this.out('BT');
      this.out(size);
      this.out(opts.render === 'clip' ? '7 Tr' : '3 Tr');
      for (const op of show) this.out(op);
      this.out('ET');
      // The render mode is graphics state: back to filling for text drawn before the Q.
      this.out(opts.render === 'clip' ? `0 Tr${spacing ? ' 0 Tc' : ''}` : 'Q');
      return this;
    }
    const fill = this.textFill;
    this.out('q');
    if (fill) {
      const alpha = fill.alpha ? this.shadings.get(fill.alpha) : undefined;
      if (alpha?.pattern.colors.length) {
        // The stop opacities: the same glyphs as a clip (render mode 7), painted with the
        // grey shading, as the luminosity of a soft mask.
        const mask = newSink();
        mask.fonts.add(font.key);
        mask.shadings.add(fill.alpha!);
        mask.ops.push('BT', size, '7 Tr', ...show, 'ET', `${(fill.matrix ?? new PdfMatrix(1, 0, 0, 1, 0, 0)).toString()} cm`, `/${alpha.name} sh`);
        const pad = this.fontSize;
        const bbox = [left - pad, y - 2 * pad, right + pad, y + (lines.length - 1) * lead + pad];
        const form = `fm${this.forms.size + 1}`;
        this.forms.set(form, { name: `Fm${this.forms.size + 1}`, space: 'DeviceGray', ...this.maskInPagePoints(mask, bbox) });
        this.useMask(form);
      }
      this.out('/Pattern cs');
      this.out(`/${this.patternFor(fill)} scn`);
    }
    this.out('BT');
    this.out(size);
    if (!fill) this.out(colorOp(rgb[0], rgb[1], rgb[2], false));
    for (const op of show) this.out(op);
    this.out('ET');
    this.out('Q');
    return this;
  }

  private hiddenTextEnabled = true;
  private tagging: { lang?: string; title?: string } | null = null;
  private markedDepth = 0;

  /** Enable PDF structure tagging (plan 383 M8) for this document. */
  enableTagging(opts: { lang?: string; title?: string }): this {
    this.tagging = {
      ...(opts.lang?.trim() ? { lang: opts.lang.trim() } : {}),
      ...(opts.title?.trim() ? { title: opts.title.trim() } : {}),
    };
    if (!this.current.artifactOpen && this.sinkStack.length === 0) {
      this.current.ops.push('/Artifact BMC');
      this.current.artifactOpen = true;
    }
    return this;
  }

  /** Open a marked-content sequence (`P`, `Figure`, or `Artifact`) on the active page. */
  beginMarkedContent(tag: 'P' | 'Figure' | 'Artifact', opts?: { alt?: string }): this {
    if (!this.tagging || this.sinkStack.length > 0) return this;
    this.flushPath();
    if (tag === 'Artifact') {
      if (this.markedDepth === 0 && this.current.artifactOpen) return this;
      this.markedDepth++;
      this.out('/Artifact BMC');
      return this;
    }
    if (this.markedDepth === 0 && this.current.artifactOpen) {
      this.out('EMC');
      this.current.artifactOpen = false;
    }
    const mcid = this.current.structItems.length;
    this.current.structItems.push({ tag, mcid, ...(opts?.alt?.trim() ? { alt: opts.alt.trim() } : {}) });
    this.markedDepth++;
    this.out(`/${tag} << /MCID ${mcid} >> BDC`);
    return this;
  }

  /** Close the most recently opened marked-content sequence. */
  endMarkedContent(): this {
    if (!this.tagging || this.sinkStack.length > 0 || this.markedDepth <= 0) return this;
    this.flushPath();
    this.markedDepth--;
    this.out('EMC');
    if (this.markedDepth === 0 && !this.current.artifactOpen) {
      this.out('/Artifact BMC');
      this.current.artifactOpen = true;
    }
    return this;
  }

  /** Enable or disable invisible searchable text behind outlined/pictured runs (plan 383). */
  setHiddenText(on: boolean): this {
    this.hiddenTextEnabled = on;
    return this;
  }

  /**
   * Emit invisible searchable text (render mode 3 + PDF ActualText) over an outlined
   * or pictured run using a tiny embedded Type 3 font (PDF/X-4 safe, Unicode-exact).
   */
  hiddenText(text: string, x: number, y: number, widthPt: number, fontSizePt?: number): this {
    if (!this.hiddenTextEnabled || !text?.trim()) return this;
    const key = '__lolly_hidden';
    if (!this.fonts.has(key)) {
      this.fonts.set(key, { key, name: 'Fht', standard: 'Helvetica', std: null, sfnt: null, gids: new Set(), toUnicode: new Map() });
    }
    this.sink.fonts.add(key);
    const size = Math.max(1, fontSizePt || this.fontSize || 12);
    const w = Math.max(1, widthPt > 0 ? widthPt : size * Math.max(1, text.length) * 0.5);
    let hex = 'FEFF';
    for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
    this.out(`q BT /Fht ${num(size)} Tf 3 Tr ${num(w / size)} 0 0 -1 ${num(x)} ${num(y)} Tm /Span << /ActualText <${hex}> >> BDC (a) Tj EMC ET Q`);
    return this;
  }

  /**
   * Whether text() can draw this string in the active font as it stands. An embedded face
   * is addressed one glyph per character, so it needs a glyph for each. A base-14 face
   * takes WinAnsi only, and encodeText below replaces anything else with a question mark.
   */
  canSetText(text: string): boolean {
    const font = this.activeFont;
    if (font.sfnt) {
      for (const ch of text) if (!/\s/.test(ch) && !font.sfnt.gidFor(ch.codePointAt(0)!)) return false;
      return true;
    }
    // The encoder on its own: base14() embeds a font object, which a run that goes on to
    // outline must not leave in the file.
    const { StandardFontEmbedder, StandardFonts } = this.lib;
    const named = StandardFonts[font.standard as keyof typeof StandardFonts] ?? StandardFonts.Helvetica;
    try { StandardFontEmbedder.for(String(named) as Parameters<typeof StandardFontEmbedder.for>[0]).encodeText(text); return true; } catch { return false; }
  }

  private encodeText(text: string, font: FontEntry): string {
    if (font.sfnt) {
      let hex = '';
      for (const ch of text) {
        const cp = ch.codePointAt(0)!;
        const gid = font.sfnt.gidFor(cp);
        font.gids.add(gid);
        if (!font.toUnicode.has(gid)) font.toUnicode.set(gid, cp);
        hex += gid.toString(16).padStart(4, '0');
      }
      return `<${hex}>`;
    }
    const std = this.base14(font);
    try { return std.encodeText(text).toString(); }
    catch { return std.encodeText(toWinAnsi(text)).toString(); }
  }

  // ── document metadata ───────────────────────────────────────────────────────

  setProperties(props: PdfMetaProperties): this {
    this.meta = { ...this.meta, ...props };
    return this;
  }

  /** Anything the render could not do, for the caller to put in the host log. */
  takeWarnings(): string[] {
    const out = this.warnings;
    this.warnings = [];
    return out;
  }

  // ── output ──────────────────────────────────────────────────────────────────

  async output(kind: 'blob' | 'arraybuffer' = 'blob'): Promise<Blob | ArrayBuffer> {
    // Built once: build() writes the page content and resource dictionaries into the
    // document, so a second run would register every image and font again.
    this.built ??= this.build();
    const bytes = await this.built;
    if (kind === 'arraybuffer') {
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    }
    return new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
  }

  private async build(): Promise<Uint8Array> {
    const { PDFName } = this.lib;
    const doc = this.doc;
    const ctx = doc.context;

    const creator = this.meta.creator || 'Lolly';
    doc.setProducer(creator);
    doc.setCreator(creator);
    if (this.meta.author) doc.setAuthor(this.meta.author);
    if (this.meta.title) doc.setTitle(this.meta.title);
    if (this.meta.subject) doc.setSubject(this.meta.subject);
    if (this.meta.keywords) doc.setKeywords([this.meta.keywords]);

    const imageRefs = new Map<string, PDFRef>();
    for (const [src] of this.images) imageRefs.set(src, await this.embedImage(src));

    // Only fonts a run actually drew with: a document whose text was all outlined
    // to paths carries no font object at all, which is what PDF/X wants to see. A
    // run drawn inside a transparency group counts too.
    const drawn = new Set<string>();
    for (const sink of [...this.pages, ...[...this.forms.values()].map(f => f.sink)]) for (const key of sink.fonts) drawn.add(key);
    const fontRefs = new Map<string, PDFRef>();
    for (const key of drawn) {
      if (key === '__lolly_hidden') {
        fontRefs.set(key, this.buildHiddenType3Font());
        continue;
      }
      const font = this.fonts.get(key);
      if (!font) continue;
      fontRefs.set(key, font.sfnt ? await this.buildEmbeddedFont(font) : this.base14(font).ref);
    }

    const shadingRefs = new Map<string, PDFRef | null>();
    for (const [key, entry] of this.shadings) shadingRefs.set(key, buildShading(ctx, entry.pattern));

    // Forms are numbered first, because a group can hold another group and the soft
    // mask in an ExtGState points at its luminosity group.
    const formRefs = new Map<string, PDFRef>();
    for (const key of this.forms.keys()) formRefs.set(key, ctx.nextRef());

    const gstateRefs = new Map<string, PDFRef>();
    for (const [key, entry] of this.gstates) {
      gstateRefs.set(key, ctx.register(ctx.obj(entry.mask
        ? { Type: 'ExtGState', SMask: { Type: 'Mask', S: 'Luminosity', G: formRefs.get(entry.mask)!, BC: [0] } }
        : { Type: 'ExtGState', ca: entry.gs!.opacity, CA: entry.gs!.strokeOpacity, ...(entry.gs!.blend ? { BM: entry.gs!.blend } : {}) })));
    }

    const patternRefs = new Map<string, PDFRef | null>();
    for (const [key, entry] of this.patterns) {
      if ('tile' in entry) {
        patternRefs.set(key, ctx.register(ctx.flateStream('/Tile Do', {
          Type: 'Pattern', PatternType: 1, PaintType: 1, TilingType: 1,
          BBox: [0, 0, entry.width, entry.height], XStep: entry.width, YStep: entry.height,
          Matrix: entry.matrix, Resources: { XObject: { Tile: formRefs.get(entry.tile)! } },
        })));
        continue;
      }
      const shading = shadingRefs.get(entry.shading);
      patternRefs.set(key, shading ? ctx.register(ctx.obj({ PatternType: 2, Shading: shading, Matrix: entry.matrix })) : null);
    }

    // A form leaves out the obsolete ProcSet, which a file of many small groups pays for
    // once per group.
    const resourcesOf = (sink: Sink, form = false): PdfResources => {
      const resources: PdfResources = form ? {} : { ProcSet: ['PDF', 'Text', 'ImageB', 'ImageC', 'ImageI'] };
      collect(resources, 'Font', sink.fonts, this.fonts, fontRefs);
      collect(resources, 'XObject', sink.images, this.images, imageRefs);
      collect(resources, 'XObject', sink.forms, this.forms, formRefs);
      collect(resources, 'Shading', sink.shadings, this.shadings, shadingRefs);
      collect(resources, 'ExtGState', sink.gstates, this.gstates, gstateRefs);
      collect(resources, 'Pattern', sink.patterns, this.patterns, patternRefs);
      return resources;
    };
    for (const [key, form] of this.forms) {
      // A soft mask's luminosity group must state its colour space. A content group
      // states none and blends in its parent's, so a CMYK print export keeps its PDF/X
      // claim (packages/node-shell/src/pdfx.ts groupCsOk refuses an RGB group). A content
      // group is isolated, as the CSS stacking context it stands for is: a blend mode
      // inside one blends with what the group itself drew, not with the page.
      const group = form.space === 'DeviceGray'
        ? { S: 'Transparency', CS: 'DeviceGray' }
        : { S: 'Transparency', I: true };
      ctx.assign(formRefs.get(key)!, ctx.flateStream(form.sink.ops.join('\n'), {
        Type: 'XObject', Subtype: 'Form', BBox: form.bbox, ...(form.matrix ? { Matrix: form.matrix.map(v => Number(fine(v))) } : {}), Group: group,
        Resources: resourcesOf(form.sink, true),
      }));
    }

    for (const [pageIndex, page] of this.pages.entries()) {
      if (page.artifactOpen) {
        page.ops.push('EMC');
        page.artifactOpen = false;
      }
      page.page.node.set(PDFName.of('Resources'), ctx.obj(resourcesOf(page)));
      page.page.node.set(PDFName.of('Contents'), ctx.register(ctx.flateStream(page.ops.join('\n'))));
      if (this.tagging) {
        page.page.node.set(PDFName.of('StructParents'), this.lib.PDFNumber.of(pageIndex));
      }
    }

    if (this.tagging) {
      const { PDFNumber, PDFString } = this.lib;
      const structRootRef = ctx.nextRef();
      const docElemRef = ctx.nextRef();
      const parentTreeRef = ctx.nextRef();
      const allElemRefs: PDFRef[] = [];
      const nums: Array<ReturnType<typeof PDFNumber.of> | ReturnType<typeof ctx.obj>> = [];
      for (const [pageIndex, page] of this.pages.entries()) {
        const pageElems: PDFRef[] = [];
        for (const item of page.structItems) {
          const ref = ctx.register(ctx.obj({
            Type: 'StructElem',
            S: item.tag,
            P: docElemRef,
            Pg: page.page.ref,
            K: PDFNumber.of(item.mcid),
            ...(item.alt ? { Alt: PDFString.of(item.alt) } : {}),
          }));
          pageElems.push(ref);
          allElemRefs.push(ref);
        }
        nums.push(PDFNumber.of(pageIndex), ctx.obj(pageElems));
      }
      ctx.assign(parentTreeRef, ctx.obj({ Nums: ctx.obj(nums) }));
      ctx.assign(docElemRef, ctx.obj({ Type: 'StructElem', S: 'Document', P: structRootRef, K: allElemRefs }));
      ctx.assign(structRootRef, ctx.obj({
        Type: 'StructTreeRoot',
        K: [docElemRef],
        ParentTree: parentTreeRef,
        ParentTreeNextKey: PDFNumber.of(this.pages.length),
      }));
      doc.catalog.set(PDFName.of('MarkInfo'), ctx.obj({ Marked: true }));
      doc.catalog.set(PDFName.of('StructTreeRoot'), structRootRef);
      if (this.tagging.lang) doc.catalog.set(PDFName.of('Lang'), PDFString.of(this.tagging.lang));
      const title = this.meta.title || this.tagging.title;
      if (title) {
        if (!this.meta.title) doc.setTitle(title);
        doc.catalog.set(PDFName.of('ViewerPreferences'), ctx.obj({ DisplayDocTitle: true }));
      }
    }

    const bytes = await doc.save({ useObjectStreams: false });
    const enc = this.encryption;
    return enc?.userPassword
      ? encryptPdfRc4(bytes, enc.userPassword, enc.userPermissions ?? ['print'])
      : bytes;
  }

  private async embedImage(src: string): Promise<PDFRef> {
    const data = await bytesForSource(src);
    const bytes = data?.bytes;
    try {
      if (bytes && bytes.length > 3) {
        if (bytes[0] === 0x89 && bytes[1] === 0x50) return (await this.doc.embedPng(bytes)).ref;
        if (bytes[0] === 0xff && bytes[1] === 0xd8) return (await this.doc.embedJpg(bytes)).ref;
      }
      this.warnings.push(`pdf: an image could not be embedded (${data?.mime || 'unreadable source'}) and was left blank`);
    } catch (err) {
      this.warnings.push(`pdf: an image could not be embedded - ${(err as Error).message}`);
    }
    return (await this.doc.embedPng(BLANK_PNG)).ref;
  }

  /** Minimal embedded Type 3 font for invisible ActualText spans (PDF/X-4 safe). */
  private buildHiddenType3Font(): PDFRef {
    const ctx = this.doc.context;
    const { PDFName, PDFNumber } = this.lib;
    const procRef = ctx.register(ctx.flateStream('1000 0 0 -200 1000 800 d1\n'));
    return ctx.register(ctx.obj({
      Type: 'Font',
      Subtype: 'Type3',
      FontBBox: [0, -200, 1000, 800],
      FontMatrix: [0.001, 0, 0, 0.001, 0, 0],
      CharProcs: ctx.obj({ a: procRef }),
      Encoding: ctx.obj({ Type: 'Encoding', Differences: [PDFNumber.of(97), PDFName.of('a')] }),
      FirstChar: 97,
      LastChar: 97,
      Widths: [1000],
    }));
  }

  /** The Type0 / CIDFontType2 object set for one embedded face. */
  private async buildEmbeddedFont(font: FontEntry): Promise<PDFRef> {
    const { PDFString } = this.lib;
    const ctx = this.doc.context;
    const sfnt = font.sfnt!;
    const index = Number(font.name.slice(1));
    const tag = Array.from({ length: 6 }, (_, position) => String.fromCharCode(65 + Math.floor(index / 26 ** position) % 26)).join('');
    const subsetName = `${tag}+${sfnt.postScriptName}`;
    const scale = 1000 / sfnt.unitsPerEm;
    if (!canEmbedPdfSubset(sfnt.bytes)) throw new Error('This font does not permit supported PDF subset embedding. Use Outline.');
    const subset = this.fontSubset ? await this.fontSubset(sfnt.bytes, [...font.gids]) : subsetSfnt(sfnt, font.gids);
    const fileRef = ctx.register(ctx.flateStream(subset, { Length1: subset.length }));

    const descriptor = ctx.register(ctx.obj({
      Type: 'FontDescriptor',
      FontName: subsetName,
      // 4 is the symbolic flag: an Identity-H run addresses glyphs directly, so
      // no standard encoding is being claimed. 64 adds the italic bit.
      Flags: 4 | (sfnt.italicAngle !== 0 || sfnt.italic ? 64 : 0),
      FontBBox: sfnt.bbox.map(v => Math.round(v * scale)),
      ItalicAngle: Math.round(sfnt.italicAngle),
      Ascent: Math.round(sfnt.ascent * scale),
      Descent: Math.round(sfnt.descent * scale),
      CapHeight: Math.round(sfnt.capHeight * scale),
      StemV: 80,
      FontFile2: fileRef,
    }));

    // Widths for the glyphs this document drew, in the compact [gid [w]] form.
    const widths: (number | number[])[] = [];
    for (const gid of [...font.gids].sort((a, b) => a - b)) {
      widths.push(gid, [Math.round(sfnt.advance(gid) * scale)]);
    }

    const descendant = ctx.register(ctx.obj({
      Type: 'Font',
      Subtype: 'CIDFontType2',
      BaseFont: subsetName,
      CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 },
      FontDescriptor: descriptor,
      DW: 1000,
      W: widths,
      CIDToGIDMap: 'Identity',
    }));

    return ctx.register(ctx.obj({
      Type: 'Font',
      Subtype: 'Type0',
      BaseFont: subsetName,
      Encoding: 'Identity-H',
      DescendantFonts: [descendant],
      ToUnicode: ctx.register(ctx.flateStream(buildToUnicode(font.toUnicode))),
    }));
  }
}

/** Build a document. Async so pdf-lib stays a lazy import. */
export async function createPdfDoc(opts: PdfDocOptions = {}): Promise<PdfDoc> {
  const lib = await import('pdf-lib');
  const doc = await lib.PDFDocument.create();
  return new PdfDoc(lib, doc, opts);
}

/** Add one resource category to a page's resource dictionary, when it used one. */
function collect(
  resources: PdfResources,
  category: string,
  used: Set<string>,
  registry: Map<string, { name: string }>,
  refs: Map<string, PDFRef | null>,
): void {
  if (!used.size) return;
  // Merged into what the category already holds: images and forms are both XObjects.
  const prior = resources[category];
  const dict: Record<string, PDFRef> = prior && !Array.isArray(prior) ? prior : {};
  for (const key of used) {
    const entry = registry.get(key);
    const ref = refs.get(key);
    if (entry && ref) dict[entry.name] = ref;
  }
  if (Object.keys(dict).length) resources[category] = dict;
}

function normaliseFormat(format: [number, number], orientation?: 'portrait' | 'landscape'): [number, number] {
  let [w, h] = format;
  if (!(w > 0)) w = 1;
  if (!(h > 0)) h = 1;
  if (orientation === 'landscape' && h > w) return [h, w];
  if (orientation === 'portrait' && w > h) return [h, w];
  return [w, h];
}

function fontKey(name: string, style: string): string {
  return `${String(name).toLowerCase()}|${String(style).toLowerCase()}`;
}

/** Map the family + style a caller asks for onto one of the base-14 faces. */
function standardFontName(name: string, style: string): string {
  const s = String(style).toLowerCase();
  const bold = s.includes('bold');
  const italic = s.includes('italic') || s.includes('oblique');
  const family = String(name).toLowerCase();
  if (family.includes('courier') || family.includes('mono')) {
    return bold && italic ? 'CourierBoldOblique' : bold ? 'CourierBold' : italic ? 'CourierOblique' : 'Courier';
  }
  if (family.includes('times')) {
    return bold && italic ? 'TimesRomanBoldItalic' : bold ? 'TimesRomanBold' : italic ? 'TimesRomanItalic' : 'TimesRoman';
  }
  return bold && italic ? 'HelveticaBoldOblique' : bold ? 'HelveticaBold' : italic ? 'HelveticaOblique' : 'Helvetica';
}

/** Drop to the characters a base-14 font can actually paint. */
function toWinAnsi(text: string): string {
  let out = '';
  for (const ch of text) out += ch.codePointAt(0)! < 256 ? ch : '?';
  return out;
}

/** The CMap that lets a reader copy text back out of an embedded font run. */
function buildToUnicode(map: Map<number, number>): string {
  const entries = [...map.entries()].sort((a, b) => a[0] - b[0]);
  const hex4 = (v: number): string => v.toString(16).padStart(4, '0');
  const chunks: string[] = [];
  for (let i = 0; i < entries.length; i += 100) {
    const slice = entries.slice(i, i + 100);
    const body = slice.map(([gid, cp]) => {
      let value: string;
      if (cp > 0xffff) {
        const v = cp - 0x10000;
        value = `${hex4(0xd800 + (v >> 10))}${hex4(0xdc00 + (v & 0x3ff))}`;
      } else {
        value = hex4(cp);
      }
      return `<${hex4(gid)}> <${value}>`;
    }).join('\n');
    chunks.push(`${slice.length} beginbfchar\n${body}\nendbfchar`);
  }
  return [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
    ...chunks,
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');
}

/** A gradient as a shading dictionary whose colour function keeps every stop exactly:
 *  one exponential (Type 2) function per stop pair, stitched (Type 3) at the stop
 *  offsets. A sampled table would blur a hard stop and move a stop that sits between
 *  samples; the stitching function reproduces the authored ramp at its real positions. */
function buildShading(ctx: PDFContext, pattern: PdfShadingPattern): PDFRef | null {
  const stops = [...pattern.colors].sort((a, b) => a.offset - b.offset);
  if (!stops.length) return null;
  if (stops[0]!.offset !== 0) stops.unshift({ offset: 0, color: stops[0]!.color });
  if (stops[stops.length - 1]!.offset !== 1) stops.push({ offset: 1, color: stops[stops.length - 1]!.color });
  const channels = pattern.space === 'DeviceGray' ? [0] : [0, 1, 2];
  const unit = (color: number[]): number[] => channels.map(c => Math.max(0, Math.min(1, (color[c] ?? 0) / 255)));
  const fns: PDFRef[] = [];
  const bounds: number[] = [];
  const encode: number[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]!;
    const b = stops[i + 1]!;
    // Two stops at one offset are a hard edge: the next segment starts at b's colour,
    // so the zero-length segment adds nothing (and Bounds must strictly increase).
    if (b.offset <= a.offset) continue;
    fns.push(ctx.register(ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: unit(a.color), C1: unit(b.color), N: 1 })));
    if (fns.length > 1) bounds.push(a.offset);
    encode.push(0, 1);
  }
  if (!fns.length) {
    const only = unit(stops[0]!.color);
    fns.push(ctx.register(ctx.obj({ FunctionType: 2, Domain: [0, 1], C0: only, C1: only, N: 1 })));
    encode.push(0, 1);
  }
  const fn = fns.length === 1
    ? fns[0]!
    : ctx.register(ctx.obj({ FunctionType: 3, Domain: [0, 1], Functions: fns, Bounds: bounds, Encode: encode }));
  return ctx.register(ctx.obj({
    ShadingType: pattern.type === 'axial' ? 2 : 3,
    ColorSpace: pattern.space,
    Coords: pattern.coords,
    Function: fn,
    Extend: [true, true],
  }));
}
