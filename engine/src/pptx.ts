// SPDX-License-Identifier: MPL-2.0
/**
 * PPTX (PowerPoint / OOXML) builder. Pure, DOM-free, platform-agnostic.
 *
 * A .pptx is a ZIP of XML parts. This module owns the OOXML *scaffolding* (content
 * types, relationships, a minimal slide master + blank layout + theme,
 * presentation.xml, per-slide XML, docProps) and serializes each slide's SHAPES to
 * DrawingML. The shell walks the DOM into shapes + media and zips the returned parts
 * with fflate; the engine never touches a DOM.
 *
 * The point of the format (per its use): TRANSPORT the page's treated images and
 * vectors into PowerPoint so a user can pull each one out at full fidelity. Layout
 * is secondary. So a slide is a set of independent, extractable objects:
 *   • pic  : a raster image at native resolution (extract the real photo), OR a
 *            VECTOR embedded as a real SVG via PowerPoint's asvg:svgBlip extension
 *            (a PNG fallback blip and the .svg itself; modern PowerPoint renders the
 *            SVG and can even "Convert to Shape"; old viewers show the PNG).
 *   • text : a native, editable text box (font size / colour / weight / align).
 *   • rect : a solid/gradient block or border (light layout context).
 *
 * A PPTX has a SINGLE deck-wide slide size (p:sldSz); the shell sizes it from page 0.
 *
 * Two namespace traps (both handled): the .rels CONTAINER ns is
 * …/package/2006/relationships, NOT the …/officeDocument/… Type base; and the SVG
 * blip extension needs the fixed Microsoft ext GUID. Fully node:test-able: it returns
 * strings + byte arrays, no zip, no DOM, no deps.
 */

import { parseSvgPath } from './svg-path.ts';
import { corePropsXml } from './ooxml-props.ts';
import { base64ToBytes } from './bytes.ts';

export const EMU_PER_INCH = 914400;
export const EMU_PER_PX = EMU_PER_INCH / 96; // CSS px at the 96-DPI convention

// ─── Shape model (all geometry in EMU; the shell converts px → EMU) ─────────────
export type PptxFill =
  | { solid: string; alpha?: number }
  | { grad: Array<{ pos: number; color: string; alpha?: number }>; angle: number };

export interface PptxRun {
  text: string; sizePt: number; color?: string; bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; font?: string;
  /** Text colour opacity 0..1 (an `<a:alpha>` child on the run colour). Charts
   *  paint secondary labels at partial opacity; carrying it keeps the native
   *  text lowering from bailing to raster over a tint. Omitted = opaque. */
  alpha?: number;
  /** Internal hyperlink: jump to another slide by 0-based index (an agenda/ToC link).
   *  buildPptxParts emits the `a:hlinkClick` + a slide→slide relationship for it. */
  linkSlide?: number;
  /** Baseline shift: `'sup'` (`30000`), `'sub'` (`-25000`), or a DrawingML percentage
   *  in 1/1000ths of a percent (`-100000` to `100000`). Omitted = normal baseline. */
  baseline?: number | 'sup' | 'sub';
  /** Space added after every character, in points. Negative tightens. Omitted = none. */
  spacingPt?: number;
}
/** A paragraph. `align`/`runs` are the original contract; the rest are additive rich-text
 *  controls (bullets, indent level, spacing) and are all optional. A bare
 *  `{ runs, align }` serializes byte-for-byte as it did before they existed.
 *  `bullet`: omitted/undefined = inherit (no marker on a plain text box); `false` = force
 *  none (`<a:buNone/>`); `true` = a filled round bullet; `'number'` = auto arabic numbering;
 *  `{ char }` = a custom glyph. `level` is a 0-based indent depth (0–8). */
export interface PptxPara {
  runs: PptxRun[];
  align?: 'l' | 'ctr' | 'r' | 'just';
  level?: number;
  bullet?: boolean | 'number' | { char?: string };
  /** Marker colour (`<a:buClr>`) for a bulleted/numbered paragraph - brand templates
   *  colour their arrow bullets and list numbers. Omitted = inherit the run colour. */
  bulletColor?: string;
  /** Line spacing as a PERCENT: 100 = single, 150 = 1.5×. (Not a fraction: 1.5 clamps to 1%.) */
  lineSpacingPct?: number;
  /** Exact line pitch in points (`<a:spcPts>`), which wins over `lineSpacingPct`. A CSS
   *  line-height is a multiple of the font size, not of the face's own line height, so
   *  an exact pitch is the one spacing that renders alike in every viewer and on every OS
   *  (one face's single spacing differs between its Mac and Windows metrics). */
  lineSpacingPt?: number;
  spaceBeforePt?: number;
  spaceAfterPt?: number;
}

/** `geom: 'ellipse'` draws PowerPoint's own ellipse preset (a circle when cx equals cy);
 *  otherwise the rect is square-cornered, or a roundRect when it carries a `radius`. */
/** `name` is the shape's object name. Morph matches shapes whose names start with `!!` from slide to slide. */
export interface PptxRect { kind: 'rect'; x: number; y: number; cx: number; cy: number; rot?: number; fill?: PptxFill; line?: { color: string; w: number; alpha?: number }; radius?: number; geom?: 'ellipse'; anim?: PptxAnim; name?: string }
/** A NATIVE custom-geometry vector shape (`p:sp` with `a:custGeom`). Its `paths` are
 *  SVG `d` strings whose coordinates already live in this shape's EMU box space
 *  (0..cx, 0..cy). The emitter parses each with parseSvgPath and lowers M/L/C/Z to
 *  a:moveTo / a:lnTo / a:cubicBezTo / a:close inside one `a:path w=cx h=cy`, so holes
 *  (opposite-wound subpaths) survive. Solid fill + solid stroke only; svg-custgeom.ts
 *  bails to a raster pic for gradients/filters/opacity/blend. */
export interface PptxPath { kind: 'path'; x: number; y: number; cx: number; cy: number; rot?: number; fill?: PptxFill; line?: { color: string; w: number; alpha?: number; head?: PptxLineEnd; tail?: PptxLineEnd }; paths: Array<{ d: string }>; anim?: PptxAnim; }
export interface PptxText {
  kind: 'text'; x: number; y: number; cx: number; cy: number; rot?: number; paras: PptxPara[]; anchor?: 't' | 'ctr' | 'b';
  /** Bind this text to a layout placeholder (emits `<p:ph>` in nvPr). The shape KEEPS its
   *  own xfrm - the same pattern real templates use, so a viewer that
   *  drops the layout still renders the text where it was. Bound text is what makes
   *  outline view / Reset Slide / re-layout work in PowerPoint. */
  ph?: { type: PptxPhType; idx?: number };
  /** Native animation (plans/175 WP-E) - see PptxAnim below. */
  anim?: PptxAnim;
  /** The words stay on the lines they were given, however wide the reader's font draws them. */
  nowrap?: boolean;
}
/** A picture. `media` is the index (into the slide's media[]) of the raster blip;
 *  `svg`, when set, is the index of an .svg part embedded via svgBlip (media is then
 *  the PNG fallback). */
export interface PptxPic {
  kind: 'pic'; x: number; y: number; cx: number; cy: number; rot?: number; media: number; svg?: number; name?: string;
  /** Source crop (object-fit:cover), as fractions 0..1 cropped off each edge. The
   *  blip stays the full image (un-croppable in PowerPoint), only the view is cropped. */
  srcRect?: { l?: number; t?: number; r?: number; b?: number };
  /** Mirror the picture about its own vertical (flipH) or horizontal (flipV) axis, on
   *  the shape's xfrm. DrawingML applies `srcRect` in source space before the flip, as
   *  CSS applies object-fit before a scale(-1, 1), so a crop needs no swap. */
  flipH?: boolean;
  flipV?: boolean;
  /** The picture's opacity 0..1, written as `<a:alphaModFix>` on the blip. 1 or absent = opaque. */
  alpha?: number;
  /** Native animation (plans/175 WP-E) - see PptxAnim below. */
  anim?: PptxAnim;
}
/** A cell border edge (colour + width in EMU). */
export interface PptxLine { color: string; w: number; }
/** One table cell. Content is either `paras` (full rich-text model) or the `text`
 *  shorthand (a single run styled by the `bold`/`color`/`sizePt`/`font` shorthands).
 *  `colSpan`/`rowSpan` > 1 merge to the right/down; the covered grid positions are
 *  filled with hMerge/vMerge markers automatically. The author supplies only the
 *  visible (origin) cells per row, never the swallowed ones. */
export interface PptxTableCell {
  paras?: PptxPara[];
  text?: string;
  fill?: string;
  align?: 'l' | 'ctr' | 'r' | 'just';
  anchor?: 't' | 'ctr' | 'b';
  colSpan?: number;
  rowSpan?: number;
  bold?: boolean; color?: string; sizePt?: number; font?: string;
  margin?: number;
  borders?: { l?: PptxLine; r?: PptxLine; t?: PptxLine; b?: PptxLine };
}
/** A native (editable) PowerPoint table: an inline `a:tbl` inside a `p:graphicFrame`,
 *  needing NO extra parts, rels, or content types. `cols` (per-column widths in EMU)
 *  defines the grid every row is padded/clamped to. */
export interface PptxTable {
  kind: 'table';
  x: number; y: number; cx: number; cy: number;
  cols: number[];
  rows: Array<{ h?: number; cells: PptxTableCell[] }>;
  firstRow?: boolean;
  styleId?: string;
  /** Native animation (plans/175 WP-E) - see PptxAnim below. */
  anim?: PptxAnim;
}
export type PptxShape = PptxRect | PptxText | PptxPic | PptxTable | PptxPath;

// ─── native animation (plans/175 WP-E) ──────────────────────────────────────────
/**
 * One entrance/exit effect on a shape, in the SUPPORTED OOXML subset. The vocabulary
 * here is already PowerPoint's - the shell (pptx-deck.ts) maps Lolly's richer kinds
 * onto it and logs each degrade; this module only ever emits what it names.
 *
 * The behaviours (`p:set`/`p:anim`/`p:animScale`/`p:animEffect`) are what actually
 * play; `presetID`/`presetClass` are the label PowerPoint's animation pane shows.
 */
export interface PptxEffect {
  preset: 'appear' | 'fade' | 'fly' | 'zoom' | 'zoomOut';
  /** Fly edge: the shape enters FROM this edge (or exits TOWARD it). */
  dir?: 't' | 'r' | 'b' | 'l';
  /** Effect duration, ms. */
  ms: number;
  /** Delay after the group's trigger, ms - a timed box's offset into its slide. */
  delayMs?: number;
  /**
   * Per-text-unit iteration - OOXML `<p:iterate>` with an ABSOLUTE gap, which is
   * exactly Lolly's stagger field (the typewriter maps losslessly: appear + iterate).
   */
  iterate?: { by: 'letter' | 'word'; staggerMs: number; backwards?: boolean };
  /** Easing approximation: fraction of the duration spent accelerating/decelerating,
   *  in 1000ths of a percent (0..100000) - CT_TLCommonTimeNodeData's own units. */
  accel?: number;
  decel?: number;
}
export interface PptxAnim {
  enter?: PptxEffect;
  exit?: PptxEffect;
  /** Click step: 0/absent = plays automatically with the slide; 1+ = on the Nth click
   *  (the presentation-mode `build` order, natively). */
  click?: number;
}

export interface PptxMedia { bytes: Uint8Array; ext: 'png' | 'jpeg' | 'emf' | 'svg'; }

/**
 * One narration clip attached to a slide (plans/180 section 5).
 *
 * Audio is its OWN part family, not another `PptxMedia` entry: it needs a different
 * content-type Default, a DIFFERENT relationship type (two of them, in fact), and it
 * never takes part in the image `mediaRid` numbering that `picXml` depends on. Keeping
 * the two families apart is what stops an audio clip shifting every image's rel id.
 *
 * `bytes` go into the package VERBATIM. A narration clip carries a C2PA manifest in its
 * RIFF chunks saying the voice is synthetic (plans/180 section 7), and re-encoding here
 * would strip it, so this builder never transcodes - the caller supplies the exact bytes
 * it signed.
 *
 * `durationMs` is the clip's own length, carried so a caller can derive
 * `advanceAfterMs` from it; the element itself has no duration attribute.
 * `autoplay` puts a `<p:audio>` media node in the slide's step-0 timing group, which is
 * how PowerPoint expresses "play with the slide" (there is no attribute for it).
 * `advanceAfterMs` sets `advTm` on the slide's `<p:transition>` - the deck moves on by
 * itself after that many milliseconds. A click still advances: `advClick` is left at its
 * default, so auto-advance never traps a presenter on a slide.
 */
export interface PptxAudio {
  bytes: Uint8Array;
  ext: 'wav' | 'mp3' | 'm4a';
  durationMs: number;
  autoplay?: boolean;
  advanceAfterMs?: number;
  /** The shape's name in the selection pane, e.g. the clip's file name. */
  name?: string;
}

/**
 * How this slide ARRIVES on screen - PowerPoint's own slide transition, played as the
 * deck moves from the previous slide onto this one.
 *
 * `fade` and `push` are real OOXML transitions (`<p:fade/>`, `<p:push dir="…"/>`). `morph`
 * is PowerPoint 2016's own extension: shapes with the same `!!` name travel from their
 * place on one slide to their place on the next. It is written the way PowerPoint writes
 * the element, with a fade for every reader that does not know Morph. `cut` is the absence of one, and is
 * spelled out rather than left to `undefined` so a caller can say "no transition here"
 * deliberately. Both produce no `<p:transition>` element at all, which is what keeps a
 * deck that never sets this byte-identical to the decks this builder wrote before the
 * field existed.
 *
 * `dir` applies to `push` only ('l' = the new slide pushes in from the right, moving
 * leftwards - ST_TransitionSlideDirection's own convention). `ms` is a REQUESTED length:
 * ECMA-376 only carries three speeds on `p:transition`, so it is bucketed into `spd`
 * (a real duration needs the p14 extension namespace, which is not worth its cost here).
 */
export interface PptxSlideTransition {
  kind: 'fade' | 'push' | 'cut' | 'morph';
  dir?: 'l' | 'r' | 'u' | 'd';
  ms?: number;
}

/** `notes` is the slide's speaker note (PowerPoint's Notes pane). Blank/absent =>
 *  no notes parts are emitted for this slide at all (see buildPptxParts).
 *  `layout` is a 0-based index into PptxBuildOpts.layouts (clamped; absent = 0).
 *  `transition` is how the deck moves ONTO this slide (absent = a cut).
 *  `audio` is the slide's narration clip (absent = no audio parts at all). */
export interface PptxVideo {
  bytes: Uint8Array;
  ext: 'mp4';
  poster: Uint8Array;
  autoplay?: boolean;
  loop?: boolean;
  muted?: boolean;
  durationMs: number;
  name?: string;
}
export interface PptxSlide { video?: PptxVideo; advanceAfterMs?: number; shapes: PptxShape[]; media: PptxMedia[]; notes?: string; layout?: number; transition?: PptxSlideTransition; audio?: PptxAudio; }

// ─── slide layouts (the branded layout gallery) ────────────────────────────────
/** Placeholder types this builder emits. The template convention: `title`/`ctrTitle`
 *  need no idx; `body`/`subTitle` carry idx 1+; `sldNum` conventionally idx 12. */
export type PptxPhType = 'title' | 'ctrTitle' | 'subTitle' | 'body' | 'sldNum';
/** A placeholder shape on a layout: geometry (EMU) + the role text style slides
 *  inherit + optional prompt text shown in the layout. */
export interface PptxPlaceholder {
  type: PptxPhType; idx?: number;
  x: number; y: number; cx: number; cy: number;
  anchor?: 't' | 'ctr' | 'b';
  style?: { font?: string; sizePt?: number; color?: string; align?: 'l' | 'ctr' | 'r'; bullet?: boolean };
  prompt?: string;
}
/** One branded slide layout. `shapes`/`media` are the static furniture (logo, footer,
 *  decorations - same shape vocabulary as slides, so a vector logo stays vector via
 *  svgBlip); `placeholders` are what users type into when they build new slides from
 *  the gallery. Furniture draws below placeholders (z-order: shapes then placeholders). */
export interface PptxLayout {
  name: string;
  bg?: PptxFill;
  shapes?: PptxShape[];
  media?: PptxMedia[];
  placeholders?: PptxPlaceholder[];
}

/** A DrawingML theme expressed as plain VALUES. The shell resolves the active brand's
 *  design tokens into these hexes + font names and passes them down; the engine never
 *  reads tokens, the DOM, or a brand pack. Any field omitted falls back to the neutral
 *  default scheme (see themeXml), so a partial theme is fine. Colours are `#rrggbb` or
 *  bare `rrggbb`. */
export interface PptxTheme {
  name?: string;
  colors?: {
    dk1?: string; lt1?: string; dk2?: string; lt2?: string;
    accent1?: string; accent2?: string; accent3?: string; accent4?: string; accent5?: string; accent6?: string;
    hlink?: string; folHlink?: string;
  };
  fonts?: { major?: string; minor?: string };
}

export interface PptxBuildOpts {
  emuW?: number;
  emuH?: number;
  meta?: { title?: string; description?: string; source?: string; contact?: string; author?: string; sourceAuthor?: string } | null;
  now?: string;
  /** Brand theme (values only). Threads into theme1.xml (+ the notes theme2.xml). */
  theme?: PptxTheme;
  /** The branded layout gallery. When present, every layout is emitted as a real
   *  slideLayoutN.xml (PowerPoint's "New Slide" gallery), the master gains txStyles,
   *  and each slide's rels target its own `slide.layout`. Absent/empty → the single
   *  blank layout, byte-identical to the pre-layouts output. */
  layouts?: PptxLayout[];
}

// ─── low-level helpers ──────────────────────────────────────────────────────────
// Strip the chars ILLEGAL in XML 1.0's Char production BEFORE entity-escaping. The C0
// controls (below U+0020 except tab/LF/CR) plus the non-characters U+FFFE/U+FFFF. A stray
// one in user run text, a custom bullet glyph, or a speaker note is a hard parse-fail
// (PowerPoint repair), so drop them at the single chokepoint every text value flows through.
const xmlEsc = (s: string): string =>
  s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
// Fixed GUID that flags a blip's SVG companion (Office 2016+ SVG-in-Office feature).
const SVG_EXT_URI = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}';

// Fixed GUID that hangs the p14 media reference off an audio pic's nvPr (Office 2010+
// embedded media). PowerPoint writes it on every embedded sound; without it the clip is
// a LINK only, and a package moved to another machine plays nothing.
const P14_MEDIA_EXT_URI = '{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}';
const P14_NS = 'http://schemas.microsoft.com/office/powerpoint/2010/main';

const MEDIA_CT: Record<PptxMedia['ext'], string> = {
  emf: 'image/x-emf', png: 'image/png', jpeg: 'image/jpeg', svg: 'image/svg+xml',
};
/** Content types for the AUDIO part family - deliberately separate from MEDIA_CT so a
 *  sound extension can never be mistaken for an image one at the rel-id arithmetic. */
const AUDIO_CT: Record<PptxAudio['ext'], string> = {
  wav: 'audio/wav', mp3: 'audio/mpeg', m4a: 'audio/mp4',
};

// The poster an audio `p:pic` draws. A p:pic MUST have a blipFill - it is a picture that
// happens to carry a sound - so a deck with narration needs one real image part. This is
// a 32x32 greyscale+alpha PNG of a speaker with two waves, 169 bytes, shared by every
// narrated slide in the deck (one part, N relationships) rather than repeated per slide.
const AUDIO_ICON_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAQAAADZc7J/AAAAcElEQVR42s2VUQrAIAxDc5bd/44RNj8UBekSrfhhFfII' +
  'ta14oC2cBDAZQA1ADUA/gBEAB0Bzisg5y0lEzs5+vYkD+ggrydzBF7/7HwBaD4kApgMyc7B4RrmQzKUsN5OhnQ0DxTDS' +
  'oAOgA3ABYM/vXADdSY0KmlRrpAAAAABJRU5ErkJggg==';
/** The icon's bytes, decoded once. Deterministic, so two builds of one deck match. */
const AUDIO_ICON_PNG: Uint8Array = base64ToBytes(AUDIO_ICON_B64);
/** The icon's on-slide box: 0.4in square, 0.15in in from the bottom-right corner. */
const AUDIO_ICON_EMU = Math.round(EMU_PER_INCH * 0.4);
const AUDIO_ICON_MARGIN_EMU = Math.round(EMU_PER_INCH * 0.15);
const clampInt = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(v)));
// A finite rounded integer, or `fallback` for NaN/±Infinity. Geometry that reaches an
// XML attribute must never be the literal "NaN" (schema-invalid → PowerPoint repair).
// Authored models (the tool path) can carry non-finite numbers; the DOM walker can't.
const finInt = (v: number, fallback = 0): number => (Number.isFinite(v) ? Math.round(v) : fallback);

// srgbClr, self-closing unless an alpha child is needed.
function clr(hex: string, alpha?: number): string {
  const v = (hex || '#000000').replace('#', '').slice(0, 6).toUpperCase().padStart(6, '0');
  if (alpha != null && alpha < 1) return `<a:srgbClr val="${v}"><a:alpha val="${clampInt(alpha * 100000, 0, 100000)}"/></a:srgbClr>`;
  return `<a:srgbClr val="${v}"/>`;
}

function fillXml(fill?: PptxFill): string {
  if (!fill) return '<a:noFill/>';
  if ('solid' in fill) return `<a:solidFill>${clr(fill.solid, fill.alpha)}</a:solidFill>`;
  const stops = fill.grad.map(s => `<a:gs pos="${clampInt((s.pos ?? 0) * 100000, 0, 100000)}">${clr(s.color, s.alpha)}</a:gs>`).join('');
  // CSS angle (0 = to-top, clockwise) → DrawingML ang (0 = left→right, clockwise, 60000ths).
  const ang = ((Math.round(fill.angle) - 90) % 360 + 360) % 360;
  return `<a:gradFill><a:gsLst>${stops}</a:gsLst><a:lin ang="${ang * 60000}" scaled="1"/></a:gradFill>`;
}

/** A line end DrawingML can draw: `head` sits at the path's first point, `tail` at its last. */
export type PptxLineEnd = 'triangle' | 'arrow' | 'oval' | 'diamond' | 'stealth';
const LINE_ENDS: ReadonlySet<string> = new Set<PptxLineEnd>(['triangle', 'arrow', 'oval', 'diamond', 'stealth']);
const lineEndXml = (tag: 'headEnd' | 'tailEnd', end?: PptxLineEnd): string =>
  end && LINE_ENDS.has(end) ? `<a:${tag} type="${end}"/>` : '';
const lineXml = (line?: { color: string; w: number; alpha?: number; head?: PptxLineEnd; tail?: PptxLineEnd }): string =>
  line ? `<a:ln w="${Math.max(0, Math.round(line.w))}"><a:solidFill>${clr(line.color, line.alpha)}</a:solidFill>` +
    `${lineEndXml('headEnd', line.head)}${lineEndXml('tailEnd', line.tail)}</a:ln>` : '';

// The flips are written only when true, so a shape that states none serialises as it
// did before they existed (plan 291 M4: a mirrored picture).
const xfrmXml = (s: { x: number; y: number; cx: number; cy: number; rot?: number; flipH?: boolean; flipV?: boolean }): string =>
  `<a:xfrm${s.rot ? ` rot="${Math.round(((s.rot % 360) + 360) % 360 * 60000)}"` : ''}${s.flipH === true ? ' flipH="1"' : ''}${s.flipV === true ? ' flipV="1"' : ''}>` +
  `<a:off x="${Math.round(s.x)}" y="${Math.round(s.y)}"/><a:ext cx="${Math.max(1, Math.round(s.cx))}" cy="${Math.max(1, Math.round(s.cy))}"/></a:xfrm>`;

function geomXml(radius?: number, cx = 0, cy = 0, geom?: PptxRect['geom']): string {
  if (geom === 'ellipse') return `<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>`;
  if (radius && radius > 0) {
    const adj = clampInt(radius / Math.max(1, Math.min(cx, cy)) * 100000, 0, 50000);
    return `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`;
  }
  return `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>`;
}

function rectXml(r: PptxRect, id: number): string {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${xmlEsc(r.name ?? `rect${id}`)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
    `<p:spPr>${xfrmXml(r)}${geomXml(r.radius, r.cx, r.cy, r.geom)}${fillXml(r.fill)}${lineXml(r.line)}</p:spPr>` +
    `<p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
}

// ─── custom geometry (a:custGeom) ─────────────────────────────────────────────
// The path coordinate space is the shape's own EMU box (a:path w=cx h=cy), so the
// `d` coords, already scaled into 0..cx / 0..cy by svg-custgeom.ts, map 1:1 to the
// ext. ALL subpaths of ALL `d` strings collapse into ONE a:path so a hole (an
// opposite-wound inner subpath, e.g. the counter of an "O") cuts out instead of
// becoming its own filled shape. A `d` that parses to nothing yields an empty a:path
// (schema still valid), never a missing pathLst → PowerPoint repair.
function custGeomXml(shape: PptxPath): string {
  const w = Math.max(1, Math.round(shape.cx));
  const h = Math.max(1, Math.round(shape.cy));
  let segs = '';
  for (const p of shape.paths ?? []) {
    for (const sub of parseSvgPath(p?.d ?? '')) {
      const first = sub.segments[0];
      if (!first || first.op !== 'M') continue;
      segs += `<a:moveTo><a:pt x="${finInt(first.x)}" y="${finInt(first.y)}"/></a:moveTo>`;
      for (let i = 1; i < sub.segments.length; i++) {
        const s = sub.segments[i]!;
        if (s.op === 'L') segs += `<a:lnTo><a:pt x="${finInt(s.x)}" y="${finInt(s.y)}"/></a:lnTo>`;
        else if (s.op === 'C') segs += `<a:cubicBezTo><a:pt x="${finInt(s.x1)}" y="${finInt(s.y1)}"/><a:pt x="${finInt(s.x2)}" y="${finInt(s.y2)}"/><a:pt x="${finInt(s.x)}" y="${finInt(s.y)}"/></a:cubicBezTo>`;
      }
      if (sub.closed) segs += `<a:close/>`;
    }
  }
  return `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="${w}" b="${h}"/>` +
    `<a:pathLst><a:path w="${w}" h="${h}">${segs}</a:path></a:pathLst></a:custGeom>`;
}

function pathXml(shape: PptxPath, id: number): string {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="path${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
    `<p:spPr>${xfrmXml(shape)}${custGeomXml(shape)}${fillXml(shape.fill)}${lineXml(shape.line)}</p:spPr>` +
    `<p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>`;
}

// Set by buildPptxParts around each slide's serialization (synchronous + sequential, so a
// module var is safe): maps a run's linkSlide target → the slide-jump relationship id.
let slideLinkRid: ((target: number) => string | undefined) | null = null;

/**
 * The typeface of a run or a placeholder style, written in the three slots DrawingML
 * reads a face from: `latin` for Latin, Greek and Cyrillic, `ea` for East Asian text and
 * `cs` for complex scripts. All three carry the same family, as the theme's own font
 * scheme does, so PowerPoint resolves the face it would have inherited, and a reader
 * that does not follow the theme for a text box, such as LibreOffice, still sees the face.
 * The order is the schema's (CT_TextCharacterProperties). With no family, nothing is written.
 */
function faceXml(font: string | undefined): string {
  if (!font) return '';
  const face = xmlEsc(font);
  return `<a:latin typeface="${face}"/><a:ea typeface="${face}"/><a:cs typeface="${face}"/>`;
}

function runXml(run: PptxRun): string {
  const u = run.underline ? ' u="sng"' : '';
  const strike = run.strike ? ' strike="sngStrike"' : '';
  const baselineVal = run.baseline === 'sup' ? 30000
    : run.baseline === 'sub' ? -25000
      : typeof run.baseline === 'number' && Number.isFinite(run.baseline) && run.baseline !== 0
        ? clampInt(run.baseline, -100000, 100000)
        : undefined;
  const baseline = baselineVal !== undefined ? ` baseline="${baselineVal}"` : '';
  const spc = run.spacingPt && Number.isFinite(run.spacingPt) ? ` spc="${clampInt(run.spacingPt * 100, -400000, 400000)}"` : '';
  const attrs = `lang="en-US" sz="${clampInt(run.sizePt * 100, 100, 400000)}" b="${run.bold ? 1 : 0}" i="${run.italic ? 1 : 0}"${u}${strike}${spc}${baseline} dirty="0"`;
  const fill = run.color ? `<a:solidFill>${clr(run.color, run.alpha)}</a:solidFill>` : '';
  const font = faceXml(run.font);
  // hlinkClick sits after latin/ea/cs in CT_TextCharacterProperties; the ppaction marks it an
  // internal slide jump rather than an external URL.
  const rid = run.linkSlide != null && slideLinkRid ? slideLinkRid(run.linkSlide) : undefined;
  const hlink = rid ? `<a:hlinkClick r:id="${rid}" action="ppaction://hlinksldjump"/>` : '';
  const rPr = `<a:rPr ${attrs}>${fill}${font}${hlink}</a:rPr>`;
  // A newline inside a run is a soft line break. DrawingML has no newline character in
  // <a:t> (one viewer breaks on a raw one, another spaces it, and the line pitch goes
  // uneven), so each becomes an <a:br/> between runs with the same properties.
  return String(run.text).split(/\r\n?|\n/)
    .map((part) => `<a:r>${rPr}<a:t>${xmlEsc(part)}</a:t></a:r>`)
    .join(`<a:br><a:rPr ${attrs}>${font}</a:rPr></a:br>`);
}

// EMU per indent level for bullets: PowerPoint's default outline step (~0.3").
const BULLET_STEP = 342900;
// a:pPr: attributes then children, both in strict schema order. A paragraph carrying
// only `align` still yields exactly `<a:pPr algn="…"/>` (the pre-rich-text shape), so
// existing callers are byte-for-byte unchanged.
function paraXml(p: PptxPara): string {
  const lvl = p.level && p.level > 0 ? Math.min(8, Math.round(p.level)) : 0;
  const hasBullet = p.bullet === true || p.bullet === 'number' || (typeof p.bullet === 'object' && p.bullet != null);
  const attrs: string[] = [];
  // Attributes in CT_TextParagraphProperties document order (marL, lvl, indent, algn).
  // XML treats attribute order as insignificant, but matching the schema keeps the
  // output identical to what real PowerPoint writes. A bulleted line hangs its text past
  // the marker (negative indent); a plain out-dented line just shifts its left margin.
  if (hasBullet) attrs.push(`marL="${(lvl + 1) * BULLET_STEP}"`);
  else if (lvl > 0) attrs.push(`marL="${lvl * BULLET_STEP}"`);
  if (lvl > 0) attrs.push(`lvl="${lvl}"`);
  if (hasBullet) attrs.push(`indent="-${BULLET_STEP}"`);
  if (p.align) attrs.push(`algn="${p.align}"`);
  let kids = '';
  if (p.lineSpacingPt && p.lineSpacingPt > 0) kids += `<a:lnSpc><a:spcPts val="${clampInt(p.lineSpacingPt * 100, 0, 158400)}"/></a:lnSpc>`;
  else if (p.lineSpacingPct && p.lineSpacingPct > 0) kids += `<a:lnSpc><a:spcPct val="${clampInt(p.lineSpacingPct * 1000, 1000, 1000000)}"/></a:lnSpc>`;
  if (p.spaceBeforePt && p.spaceBeforePt > 0) kids += `<a:spcBef><a:spcPts val="${clampInt(p.spaceBeforePt * 100, 0, 158400)}"/></a:spcBef>`;
  if (p.spaceAfterPt && p.spaceAfterPt > 0) kids += `<a:spcAft><a:spcPts val="${clampInt(p.spaceAfterPt * 100, 0, 158400)}"/></a:spcAft>`;
  if (hasBullet) {
    // buClr precedes buFont/buChar/buAutoNum in CT_TextParagraphProperties order.
    if (p.bulletColor) kids += `<a:buClr>${clr(p.bulletColor)}</a:buClr>`;
    if (p.bullet === 'number') kids += `<a:buFont typeface="+mj-lt"/><a:buAutoNum type="arabicPeriod"/>`;
    else {
      const ch = typeof p.bullet === 'object' && p.bullet && p.bullet.char ? p.bullet.char : '•';
      kids += `<a:buFont typeface="Arial"/><a:buChar char="${xmlEsc(ch)}"/>`;
    }
  } else if (p.bullet === false) {
    kids += `<a:buNone/>`;
  }
  const attrStr = attrs.length ? ` ${attrs.join(' ')}` : '';
  const pPr = attrs.length || kids ? (kids ? `<a:pPr${attrStr}>${kids}</a:pPr>` : `<a:pPr${attrStr}/>`) : '';
  return `<a:p>${pPr}${p.runs.map(runXml).join('')}</a:p>`;
}
const PH_TYPES: ReadonlySet<string> = new Set(['title', 'ctrTitle', 'subTitle', 'body', 'sldNum']);
// The `<p:ph>` element for a placeholder binding (shared by slide text + layout shapes).
// Unknown types are dropped (an unbound text box beats schema-invalid XML → repair).
function phXml(ph: { type: string; idx?: number } | undefined): string {
  if (!ph || !PH_TYPES.has(ph.type)) return '';
  const idx = ph.idx != null && Number.isFinite(ph.idx) && ph.idx >= 0 ? ` idx="${Math.round(ph.idx)}"` : '';
  return `<p:ph type="${ph.type}"${idx}/>`;
}

function textXml(t: PptxText, id: number): string {
  // noAutofit keeps the box at its authored geometry (matches the DOM box) so text
  // sits where the layout put it. spAutoFit grew boxes and overlapped neighbours.
  const body = `<a:bodyPr wrap="${t.nowrap ? 'none' : 'square'}" anchor="${t.anchor ?? 't'}" lIns="0" tIns="0" rIns="0" bIns="0"><a:noAutofit/></a:bodyPr>`;
  const paras = t.paras.length ? t.paras.map(paraXml).join('') : '<a:p/>';
  // A ph-bound shape is a real placeholder, not a text box: spLocks noGrp + the ph in
  // nvPr (template convention), while keeping its own xfrm (see PptxText.ph).
  const ph = phXml(t.ph);
  const nv = ph
    ? `<p:nvSpPr><p:cNvPr id="${id}" name="text${id}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr>`
    : `<p:nvSpPr><p:cNvPr id="${id}" name="text${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>`;
  return `<p:sp>${nv}` +
    `<p:spPr>${xfrmXml(t)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
    `<p:txBody>${body}<a:lstStyle/>${paras}</p:txBody></p:sp>`;
}

// media index → relationship id (rId1 is the slide layout).
const mediaRid = (i: number): string => `rId${i + 2}`;
function picXml(p: PptxPic, id: number): string {
  // A translucent picture: alphaModFix is a blip effect, and CT_Blip puts every effect
  // before the extLst that carries the svgBlip.
  const alpha = typeof p.alpha === 'number' && Number.isFinite(p.alpha) && p.alpha < 1
    ? `<a:alphaModFix amt="${clampInt(p.alpha * 100000, 0, 100000)}"/>` : '';
  const blip = p.svg != null
    ? `<a:blip r:embed="${mediaRid(p.media)}">${alpha}<a:extLst><a:ext uri="${SVG_EXT_URI}">` +
      `<asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${mediaRid(p.svg)}"/></a:ext></a:extLst></a:blip>`
    : alpha ? `<a:blip r:embed="${mediaRid(p.media)}">${alpha}</a:blip>` : `<a:blip r:embed="${mediaRid(p.media)}"/>`;
  const pct = (v?: number): string => v && v > 0 ? String(clampInt(v * 100000, 0, 99000)) : '0';
  const sr = p.srcRect;
  const srcRect = sr && (sr.l || sr.t || sr.r || sr.b)
    ? `<a:srcRect l="${pct(sr.l)}" t="${pct(sr.t)}" r="${pct(sr.r)}" b="${pct(sr.b)}"/>` : '';
  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${xmlEsc(p.name ?? `pic${id}`)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill>${blip}${srcRect}<a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${xfrmXml(p)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}

// ─── the audio part family (plans/180 section 5) ───────────────────────────────
//
// A slide's narration is a `p:pic` that draws the speaker icon and carries the sound.
// It needs THREE relationships, all outside the image `mediaRid` run:
//   • audio (r:link on `a:audioFile`) - the classic, and what old viewers read
//   • media (r:embed on the `p14:media` extension) - what PowerPoint 2010+ actually plays
//   • image (r:embed on the blip) - the poster, which is the shared speaker icon
// The first two point at the SAME sound part. Both are required: the audioFile alone is
// treated as a link, the p14 extension alone is invisible to anything pre-2010.

/**
 * The slide's narration clip, or undefined when it has none this builder can write.
 *
 * The ONE gate every audio path reads, so the rel ids, the parts map, the shape and the
 * timing tree can never disagree about whether a slide is narrated. An unknown extension
 * is dropped rather than written: there would be no content-type Default for it, and a
 * package with an undeclared part extension is a PowerPoint repair. `Object.hasOwn`, not
 * `in`, so a clip claiming `ext: 'constructor'` finds nothing.
 */
function audioOf(slide: PptxSlide): PptxAudio | undefined {
  const a = slide.audio;
  if (!a || !a.bytes || typeof a.ext !== 'string' || !Object.hasOwn(AUDIO_CT, a.ext)) return undefined;
  return a;
}

/** The rId number of a slide's FIRST audio relationship - past the layout (rId1), the
 *  images (rId2…), and the notesSlide when the slide carries a note. */
const audioRidBase = (mediaCount: number, hasNotes: boolean): number => mediaCount + 2 + (hasNotes ? 1 : 0);
/** How many relationships one audio clip takes (audio, media, image). */
const AUDIO_RELS = 3;

/** The three rel ids for a slide's audio clip, in the order slideRelsXml writes them. */
function audioRids(mediaCount: number, hasNotes: boolean): { link: string; embed: string; icon: string } {
  const b = audioRidBase(mediaCount, hasNotes);
  return { link: `rId${b}`, embed: `rId${b + 1}`, icon: `rId${b + 2}` };
}

/** The audio `p:pic`, placed small at the slide's bottom-right corner. */
function audioPicXml(audio: PptxAudio, id: number, emuW: number, emuH: number, rids: { link: string; embed: string; icon: string }): string {
  const cx = AUDIO_ICON_EMU;
  const cy = AUDIO_ICON_EMU;
  const x = Math.max(0, Math.round(emuW - cx - AUDIO_ICON_MARGIN_EMU));
  const y = Math.max(0, Math.round(emuH - cy - AUDIO_ICON_MARGIN_EMU));
  // The empty r:id on hlinkClick is PowerPoint's own shape: the action is what marks the
  // picture as a media trigger, and there is no target document to point at.
  const name = xmlEsc(audio.name?.trim() || `narration.${audio.ext}`);
  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}"><a:hlinkClick r:id="" action="ppaction://media"/></p:cNvPr>` +
    `<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>` +
    `<p:nvPr><a:audioFile r:link="${rids.link}"/>` +
    `<p:extLst><p:ext uri="${P14_MEDIA_EXT_URI}"><p14:media xmlns:p14="${P14_NS}" r:embed="${rids.embed}"/></p:ext></p:extLst>` +
    `</p:nvPr></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${rids.icon}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${xfrmXml({ x, y, cx, cy })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}

/**
 * The `<p:audio>` media node that makes a clip play when the slide arrives.
 *
 * Autoplay is not an attribute anywhere in the file format - it is a node in the slide's
 * timing tree, exactly like an entrance effect, and `delay="0"` in the step-0 group is
 * what "with the slide" means. `isNarration="1"` is what tells PowerPoint this sound is
 * the speaker rather than a sound effect (it is the flag Record Slide Show sets), and
 * `display="0"` keeps the node out of the animation pane's numbered list.
 */
function audioNodeXml(id: number, embedRid: string): string {
  return `<p:audio isNarration="1"><p:cMediaNode><p:cTn id="${id}" fill="hold" display="0">` +
    `<p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>` +
    `<p:tgtEl><p:sndTgt r:embed="${embedRid}"/></p:tgtEl></p:cMediaNode></p:audio>`;
}

// ─── native table (a:tbl) ─────────────────────────────────────────────────────
// A table is inline DrawingML in the spTree: a p:graphicFrame wrapping a:tbl. It
// needs NO extra part, relationship, or content-type entry (unlike a chart). Built-in
// table-style GUID: "Medium Style 2 - Accent 1" (what PowerPoint applies to a new
// table). srgbClr, EMU, strict child order throughout. See buildTableGrid for how
// author-supplied origin cells become a rectangular hMerge/vMerge grid.
const DEFAULT_TABLE_STYLE = '{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}';

type TcSlot =
  | { kind: 'origin'; cell: PptxTableCell; gridSpan: number; rowSpan: number }
  | { kind: 'hmerge' }
  | { kind: 'vmerge' }
  | { kind: 'hvmerge' };

// Non-finite / < 1 span → 1 (an authored model can carry NaN or a hostile huge span).
const spanOf = (v: number | undefined): number => (Number.isFinite(v) && (v as number) > 1 ? Math.floor(v as number) : 1);

// Place each row's visible (origin) cells left-to-right, skipping positions already
// covered by a span from above/left, and stamp the covered positions with merge markers
// so every row ends up exactly `nCols` cells wide (the grid MUST stay rectangular:
// gridCol count == tc-per-row count, or PowerPoint repairs). A span is clamped to the
// run of consecutive FREE cells (not just the grid edge), and every stamp is guarded
// against overwriting an existing marker. This stops a lower row's colSpan from
// clobbering an upper row's rowSpan into a contradictory hMerge+vMerge cell.
function buildTableGrid(nCols: number, rows: PptxTable['rows']): TcSlot[][] {
  const nRows = rows.length;
  const grid: (TcSlot | null)[][] = Array.from({ length: nRows }, () => Array<TcSlot | null>(nCols).fill(null));
  for (let r = 0; r < nRows; r++) {
    let c = 0;
    for (const cell of rows[r]!.cells) {
      while (c < nCols && grid[r]![c] !== null) c++;
      if (c >= nCols) break;
      // Horizontal span: shrink to the free run to this cell's right.
      let cs = Math.min(spanOf(cell.colSpan), nCols - c);
      for (let dc = 1; dc < cs; dc++) if (grid[r]![c + dc] !== null) { cs = dc; break; }
      // Vertical span: descend only while the whole cs-wide block stays free.
      let rs = Math.min(spanOf(cell.rowSpan), nRows - r);
      rows: for (let dr = 1; dr < rs; dr++) {
        for (let dc = 0; dc < cs; dc++) if (grid[r + dr]![c + dc] !== null) { rs = dr; break rows; }
      }
      grid[r]![c] = { kind: 'origin', cell, gridSpan: cs, rowSpan: rs };
      for (let dr = 0; dr < rs; dr++)
        for (let dc = 0; dc < cs; dc++) {
          if (dr === 0 && dc === 0) continue;
          if (grid[r + dr]![c + dc] !== null) continue;
          const hm = dc > 0, vm = dr > 0;
          grid[r + dr]![c + dc] = { kind: hm && vm ? 'hvmerge' : hm ? 'hmerge' : 'vmerge' };
        }
      c += cs;
    }
    for (let cc = 0; cc < nCols; cc++) if (grid[r]![cc] === null) grid[r]![cc] = { kind: 'origin', cell: {}, gridSpan: 1, rowSpan: 1 };
  }
  return grid as TcSlot[][];
}

const EMPTY_TXBODY = '<a:txBody><a:bodyPr/><a:lstStyle/><a:p/></a:txBody>';

function cellTxBody(cell: PptxTableCell): string {
  const paras: PptxPara[] = cell.paras && cell.paras.length
    ? cell.paras
    : [{ runs: cell.text ? [{ text: cell.text, sizePt: cell.sizePt ?? 12, bold: cell.bold, color: cell.color, font: cell.font }] : [], align: cell.align }];
  const body = paras.map(paraXml).join('') || '<a:p/>';
  return `<a:txBody><a:bodyPr/><a:lstStyle/>${body}</a:txBody>`;
}

const lnSideXml = (tag: string, line?: PptxLine): string =>
  line ? `<a:${tag} w="${Math.max(0, Math.round(line.w))}" cap="flat" cmpd="sng" algn="ctr"><a:solidFill>${clr(line.color)}</a:solidFill></a:${tag}>` : '';

function tcPrXml(cell: PptxTableCell): string {
  const m = cell.margin != null ? Math.max(0, Math.round(cell.margin)) : null;
  const mar = m != null
    ? ` marL="${m}" marR="${m}" marT="${Math.round(m * 0.5)}" marB="${Math.round(m * 0.5)}"`
    : ` marL="91440" marR="91440" marT="45720" marB="45720"`;
  const anchor = ` anchor="${cell.anchor ?? 'ctr'}"`;
  const b = cell.borders ?? {};
  // Child order is strict: all four borders (L,R,T,B) BEFORE the fill.
  const borders = lnSideXml('lnL', b.l) + lnSideXml('lnR', b.r) + lnSideXml('lnT', b.t) + lnSideXml('lnB', b.b);
  const fill = cell.fill ? `<a:solidFill>${clr(cell.fill)}</a:solidFill>` : '';
  return `<a:tcPr${mar}${anchor}>${borders}${fill}</a:tcPr>`;
}

function tcXml(slot: TcSlot): string {
  if (slot.kind !== 'origin') {
    const attr = slot.kind === 'hmerge' ? ' hMerge="1"' : slot.kind === 'vmerge' ? ' vMerge="1"' : ' hMerge="1" vMerge="1"';
    return `<a:tc${attr}>${EMPTY_TXBODY}<a:tcPr/></a:tc>`;
  }
  const span = slot.gridSpan > 1 ? ` gridSpan="${slot.gridSpan}"` : '';
  const rspan = slot.rowSpan > 1 ? ` rowSpan="${slot.rowSpan}"` : '';
  return `<a:tc${span}${rspan}>${cellTxBody(slot.cell)}${tcPrXml(slot.cell)}</a:tc>`;
}

// Guard rails on an authored table: bound the cell count so a hostile/typo'd model
// (100k×10k) can't OOM the grid allocation, and keep the derived column widths and the
// grid column-count in lockstep (else gridCol-count ≠ tc-count → repair).
export const MAX_TABLE_COLS = 128;
export const MAX_TABLE_ROWS = 512;

function tableXml(t: PptxTable, id: number): string {
  // Column widths drive nCols; an empty/degenerate cols[] synthesizes one column from
  // the frame width so tblGrid and every row still agree. Widths coerced finite (≥1).
  const rawCols = Array.isArray(t.cols) && t.cols.length ? t.cols : [t.cx];
  const colW = rawCols.slice(0, MAX_TABLE_COLS).map(w => Math.max(1, finInt(w, 914400)));
  const nCols = colW.length;
  const rows = (t.rows ?? []).slice(0, MAX_TABLE_ROWS);
  const grid = buildTableGrid(nCols, rows);
  const styleId = t.styleId ?? DEFAULT_TABLE_STYLE;
  const tblPr = `<a:tblPr firstRow="${t.firstRow ? 1 : 0}" bandRow="1"><a:tableStyleId>${styleId}</a:tableStyleId></a:tblPr>`;
  const tblGrid = `<a:tblGrid>${colW.map(w => `<a:gridCol w="${w}"/>`).join('')}</a:tblGrid>`;
  const fallbackH = Math.max(1, finInt((finInt(t.cy) || 0) / Math.max(1, rows.length))) || 370840;
  const trs = rows.map((row, r) => {
    const h = row.h != null ? Math.max(1, finInt(row.h, fallbackH)) : fallbackH;
    return `<a:tr h="${h}">${grid[r]!.map(tcXml).join('')}</a:tr>`;
  }).join('');
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="table${id}"/>` +
    `<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
    `<p:xfrm><a:off x="${finInt(t.x)}" y="${finInt(t.y)}"/><a:ext cx="${Math.max(1, finInt(t.cx, 914400))}" cy="${Math.max(1, finInt(t.cy, 914400))}"/></p:xfrm>` +
    `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">` +
    `<a:tbl>${tblPr}${tblGrid}${trs}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}

function shapeXml(shape: PptxShape, id: number): string {
  switch (shape.kind) {
    case 'rect':  return rectXml(shape, id);
    case 'text':  return textXml(shape, id);
    case 'pic':   return picXml(shape, id);
    case 'table': return tableXml(shape, id);
    case 'path':  return pathXml(shape, id);
  }
}

// ─── the timing tree (plans/175 WP-E) ───────────────────────────────────────────
//
// One `<p:timing>` per slide that carries any PptxAnim: a root par → the main `<p:seq>`
// → one group par per click step (step 0 fires with the slide, steps 1+ on each click)
// → an inner par → one effect par per shape effect. That triple nesting is exactly what
// PowerPoint itself writes, and diverging from it is what earns a repair prompt.
//
// The BEHAVIOURS drive playback; presetID/presetClass only label the effect in the
// animation pane. Every duration/delay is clamped, every id is unique within the tree,
// and a slide with no anim emits NOTHING - byte-identity with every deck before this.

const EFFECT_PRESET_IDS: Record<PptxEffect['preset'], number> = { appear: 1, fly: 2, fade: 10, zoom: 23, zoomOut: 23 };
/** Fly-direction bitfield (t=1, r=2, b=4, l=8) - the OOXML presetSubtype convention. */
const FLY_SUBTYPE: Record<NonNullable<PptxEffect['dir']>, number> = { t: 1, r: 2, b: 4, l: 8 };
const MAX_EFFECT_MS = 60_000;
const MAX_DELAY_MS = 600_000;
/** Longest auto-advance a slide may carry: one hour, the same ceiling the Design tool
 *  clamps a scene's own length to. A hostile value becomes a long slide, never NaN. */
const MAX_ADV_TM_MS = 3_600_000;

/** The `<p:spTgt>` every behaviour points at. */
const tgt = (spid: number): string => `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;

/** A behaviour's own cTn: duration + the easing approximation. */
function bhvrCTn(id: number, dur: number, fx: PptxEffect): string {
  const accel = fx.accel && fx.accel > 0 ? ` accel="${clampInt(fx.accel, 0, 100000)}"` : '';
  const decel = fx.decel && fx.decel > 0 ? ` decel="${clampInt(fx.decel, 0, 100000)}"` : '';
  return `<p:cTn id="${id}" dur="${dur}"${accel}${decel} fill="hold"/>`;
}

/** `style.visibility` set - entrance shows the shape up front, exit hides it at the end. */
function setVisibilityXml(id: number, spid: number, visible: boolean, delay: number): string {
  return `<p:set><p:cBhvr><p:cTn id="${id}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst></p:cTn>` +
    `${tgt(spid)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>` +
    `<p:to><p:strVal val="${visible ? 'visible' : 'hidden'}"/></p:to></p:set>`;
}

function fadeFxXml(id: number, spid: number, dur: number, entering: boolean, fx: PptxEffect): string {
  return `<p:animEffect transition="${entering ? 'in' : 'out'}" filter="fade"><p:cBhvr>${bhvrCTn(id, dur, fx)}${tgt(spid)}</p:cBhvr></p:animEffect>`;
}

/** The moving axis of a fly, as PowerPoint's own `#ppt_*` formulas (fractions of the slide). */
function flyAnimXml(id: number, spid: number, dur: number, dir: NonNullable<PptxEffect['dir']>, entering: boolean, fx: PptxEffect): string {
  const attr = dir === 'l' || dir === 'r' ? 'ppt_x' : 'ppt_y';
  const rest = `#${attr}`;
  const off = dir === 'r' ? '1+#ppt_w/2' : dir === 'l' ? '0-#ppt_w/2' : dir === 'b' ? '1+#ppt_h/2' : '0-#ppt_h/2';
  const from = entering ? off : rest;
  const to = entering ? rest : off;
  return `<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base">${bhvrCTn(id, dur, fx)}${tgt(spid)}` +
    `<p:attrNameLst><p:attrName>${attr}</p:attrName></p:attrNameLst></p:cBhvr>` +
    `<p:tavLst><p:tav tm="0"><p:val><p:strVal val="${from}"/></p:val></p:tav>` +
    `<p:tav tm="100000"><p:val><p:strVal val="${to}"/></p:val></p:tav></p:tavLst></p:anim>`;
}

function scaleFxXml(id: number, spid: number, dur: number, fromPct: number, toPct: number, fx: PptxEffect): string {
  return `<p:animScale><p:cBhvr>${bhvrCTn(id, dur, fx)}${tgt(spid)}</p:cBhvr>` +
    `<p:from x="${fromPct}" y="${fromPct}"/><p:to x="${toPct}" y="${toPct}"/></p:animScale>`;
}

/** The behaviours one effect plays, per preset × direction. */
function effectBehaviorsXml(nextId: () => number, spid: number, cls: 'entr' | 'exit', fx: PptxEffect): string {
  const dur = clampInt(fx.ms, 1, MAX_EFFECT_MS);
  const entering = cls === 'entr';
  // An entrance reveals the shape as its first act; an exit hides it as its last
  // (delay dur-1 puts the hide on the effect's final tick, PowerPoint's own shape).
  // Ids are minted in DOCUMENT order - the hide's id is drawn after the motion's.
  const show = entering ? setVisibilityXml(nextId(), spid, true, 0) : '';
  let motion = '';
  switch (fx.preset) {
    case 'appear': break; // visibility is the whole effect
    case 'fade': motion = fadeFxXml(nextId(), spid, dur, entering, fx); break;
    case 'fly': motion = flyAnimXml(nextId(), spid, dur, fx.dir ?? 'b', entering, fx); break;
    case 'zoom':
      motion = scaleFxXml(nextId(), spid, dur, entering ? 25000 : 100000, entering ? 100000 : 25000, fx)
        + fadeFxXml(nextId(), spid, dur, entering, fx);
      break;
    case 'zoomOut':
      motion = scaleFxXml(nextId(), spid, dur, entering ? 150000 : 100000, entering ? 100000 : 150000, fx)
        + fadeFxXml(nextId(), spid, dur, entering, fx);
      break;
  }
  const hide = entering ? '' : setVisibilityXml(nextId(), spid, false, Math.max(0, dur - 1));
  return show + motion + hide;
}

/**
 * One effect's `<p:par>`: the preset-labelled cTn, its (optional) text iterate, its
 * behaviours. `grpId` is the effect's index AMONG THIS SHAPE'S effects - PowerPoint's
 * own numbering, mirrored by one `<p:bldP>` per (shape, group) below. Two effects on
 * one shape sharing a group is how a timed exit after an entrance silently never
 * plays (the 2026-09-01 real-PowerPoint finding), so the group is never reused.
 */
function effectParXml(nextId: () => number, spid: number, grpId: number, cls: 'entr' | 'exit', fx: PptxEffect, nodeType: string): string {
  const id = nextId();
  const presetSubtype = fx.preset === 'fly' ? FLY_SUBTYPE[fx.dir ?? 'b'] : fx.preset === 'zoomOut' ? 32 : fx.preset === 'zoom' ? 16 : 0;
  const delay = clampInt(fx.delayMs ?? 0, 0, MAX_DELAY_MS);
  const it = fx.iterate && fx.iterate.staggerMs > 0
    ? `<p:iterate type="${fx.iterate.by === 'word' ? 'wd' : 'lt'}"${fx.iterate.backwards ? ' backwards="1"' : ''}>` +
      `<p:tmAbs val="${clampInt(fx.iterate.staggerMs, 1, MAX_EFFECT_MS)}"/></p:iterate>`
    : '';
  return `<p:par><p:cTn id="${id}" presetID="${EFFECT_PRESET_IDS[fx.preset]}" presetClass="${cls}" presetSubtype="${presetSubtype}" fill="hold" grpId="${grpId}" nodeType="${nodeType}">` +
    `<p:stCondLst><p:cond delay="${delay}"/></p:stCondLst>${it}` +
    `<p:childTnLst>${effectBehaviorsXml(nextId, spid, cls, fx)}</p:childTnLst></p:cTn></p:par>`;
}

/**
 * The whole `<p:timing>` for a slide, or '' when nothing animates and nothing plays
 * (byte-identity).
 *
 * An autoplaying narration clip needs the same tree an entrance effect does, so a slide
 * whose ONLY timed thing is its audio still gets one - the step-0 group exists, holds no
 * effects, and carries the `<p:audio>` media node.
 */
export function timingXml(slide: PptxSlide): string {
  interface Row { spid: number; grpId: number; cls: 'entr' | 'exit'; fx: PptxEffect; click: number; text: boolean }
  const rows: Row[] = [];
  slide.shapes.forEach((s, i) => {
    const anim = (s as { anim?: PptxAnim }).anim;
    if (!anim) return;
    const spid = i + 2; // slideXml's own numbering: shape i is cNvPr id i+2
    const click = clampInt(Number.isFinite(anim.click as number) ? (anim.click as number) : 0, 0, 999);
    // Each effect on a shape takes the next group number: enter 0, exit 1.
    let grp = 0;
    if (anim.enter) rows.push({ spid, grpId: grp++, cls: 'entr', fx: anim.enter, click, text: s.kind === 'text' });
    if (anim.exit) rows.push({ spid, grpId: grp++, cls: 'exit', fx: anim.exit, click, text: s.kind === 'text' });
  });
  const audio = audioOf(slide);
  const wantAudio = !!(audio && audio.autoplay);
  const wantVideo = !!slide.video?.autoplay;
  if (!rows.length && !wantAudio && !wantVideo) return '';
  const embedRid = wantAudio
    ? audioRids(slide.media.length, (slide.notes ?? '').trim() !== '').embed
    : '';
  const videoSpid = slide.shapes.length + 2 + (audio ? 1 : 0);
  if (!rows.length && !wantAudio && wantVideo) {
    return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>' +
      videoNodeXml(2, videoSpid, slide.video!) + '</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';
  }
  let n = 2; // ids 1 (root) and 2 (main seq) are taken below
  const nextId = (): number => ++n;
  const clickSet = new Set(rows.map((r) => r.click));
  if (wantAudio) clickSet.add(0); // the sound plays with the slide, so step 0 must exist
  const clicks = [...clickSet].sort((a, b) => a - b);
  const groups = clicks.map((click) => {
    // Group and inner ids first, so the tree's ids read in document order.
    const groupId = nextId();
    const innerId = nextId();
    const inGroup = rows.filter((r) => r.click === click)
      .sort((a, b) => (a.fx.delayMs ?? 0) - (b.fx.delayMs ?? 0) || a.spid - b.spid);
    const effects = inGroup.map((r, idx) => effectParXml(
      nextId, r.spid, r.grpId, r.cls, r.fx,
      // Step 0 plays with the slide; a click step's first effect is the click itself.
      click === 0 ? (idx === 0 ? 'afterEffect' : 'withEffect') : (idx === 0 ? 'clickEffect' : 'withEffect'),
    )).join('');
    // The media node rides the step-0 group, after that step's effects: the slide's
    // entrances play and the narration starts, both on arrival.
    const sound = click === 0 && wantAudio ? audioNodeXml(nextId(), embedRid) : '';
    return `<p:par><p:cTn id="${groupId}" fill="hold"><p:stCondLst><p:cond delay="${click === 0 ? '0' : 'indefinite'}"/></p:stCondLst>` +
      `<p:childTnLst><p:par><p:cTn id="${innerId}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst>` +
      `<p:childTnLst>${effects}${sound}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  }).join('');
  // One build entry per animated TEXT shape PER EFFECT GROUP - PowerPoint's own list,
  // which is what makes the pane treat the iterate units as a build and keeps a
  // shape's second effect (a timed exit) alive as its own group.
  const bldRows = rows.filter((r) => r.text);
  const bld = bldRows.length
    ? `<p:bldLst>${bldRows.map((r) => `<p:bldP spid="${r.spid}" grpId="${r.grpId}"/>`).join('')}</p:bldLst>`
    : '';
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${groups}</p:childTnLst></p:cTn>` +
    `<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>` +
    `<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
    (wantVideo ? videoNodeXml(nextId(), videoSpid, slide.video!) : '') +
    `</p:childTnLst></p:cTn></p:par></p:tnLst>${bld}</p:timing>`;
}

/**
 * The slide's `<p:transition>`, or '' when there is nothing to say.
 *
 * A `cut` (and an absent transition) emits NOTHING - not an empty element. That is the
 * byte-identity rule: every deck written before this field existed must still come out
 * of the builder unchanged, and PowerPoint's own default for a slide with no transition
 * element is exactly the cut we would be describing.
 *
 * `spd` is the only length ECMA-376 puts on this element, in three buckets, so a
 * requested millisecond count is bucketed rather than rounded: under 500 ms is fast,
 * over a second is slow, and everything between is the medium PowerPoint itself uses.
 *
 * AUTO-ADVANCE (plans/180) rides the same element: `advTm` is how long the slide holds
 * before the deck moves on by itself, which is what a narrated deck needs. It is the one
 * thing that can make this element appear on a slide with no transition at all - the
 * empty `<p:transition advTm="…"/>` PowerPoint itself writes for "After: 00:12.40" with
 * the transition set to None. `advClick` is deliberately left at its default, so a click
 * still advances and the timing never traps a presenter on a slide.
 */
function transitionXml(slide: PptxSlide): string {
  const tr = slide.transition;
  const kind = tr && tr.kind !== 'cut' ? tr.kind : null;
  const rawAdv = slide.advanceAfterMs ?? audioOf(slide)?.advanceAfterMs;
  const advTm = Number.isFinite(rawAdv as number) && (rawAdv as number) > 0
    ? clampInt(rawAdv as number, 1, MAX_ADV_TM_MS)
    : null;
  if (!kind && advTm == null) return '';
  const ms = Number.isFinite(tr?.ms as number) ? (tr!.ms as number) : 0;
  // CT_SlideTransition's attribute order is spd, advClick, advTm.
  const spd = kind ? ` spd="${ms > 0 && ms < 500 ? 'fast' : ms > 1000 ? 'slow' : 'med'}"` : '';
  const adv = advTm != null ? ` advTm="${advTm}"` : '';
  const inner = !kind ? ''
    : kind === 'push'
      ? `<p:push dir="${tr!.dir === 'r' || tr!.dir === 'u' || tr!.dir === 'd' ? tr!.dir : 'l'}"/>`
      : '<p:fade/>';
  if (kind === 'morph') {
    const slow = ` spd="slow"${adv}`;
    return '<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">' +
      '<mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159">' +
      `<p:transition${slow}><p159:morph option="byObject"/></p:transition></mc:Choice>` +
      `<mc:Fallback><p:transition${slow}><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>`;
  }
  return inner ? `<p:transition${spd}${adv}>${inner}</p:transition>` : `<p:transition${adv}/>`;
}

function slideXml(slide: PptxSlide, emuW: number, emuH: number): string {
  let id = 1;
  const shapes = slide.shapes.map(s => shapeXml(s, ++id)).join('');
  // The narration pic is appended LAST, so every animated shape keeps the spid
  // (index + 2) the timing tree already computes for it.
  const clip = audioOf(slide);
  const audio = clip
    ? audioPicXml(clip, ++id, emuW, emuH, audioRids(slide.media.length, (slide.notes ?? '').trim() !== ''))
    : '';
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">` +
    `<p:cSld><p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>` +
    `<p:grpSpPr/>` +
    shapes + audio + (slide.video ? videoPicXml(slide.video, ++id, emuW, emuH, videoRids(slide.media.length, !!(slide.notes || '').trim(), !!clip, collectLinkTargets(slide).length)) : '') +
    `</p:spTree></p:cSld><p:clrMapOvr><a:overrideClrMapping bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/></p:clrMapOvr>` +
    // CT_Slide's child order is cSld, clrMapOvr, transition, timing, extLst - so the
    // slide transition (plans/179 M4) goes here, and the timing tree (plans/175 WP-E)
    // straight after it. Out of order, PowerPoint offers to repair the file.
    transitionXml(slide) +
    timingXml(slide) +
    `</p:sld>`
  );
}

// Video relationships follow images, notes, narration and internal slide links.
function videoRids(mediaCount: number, notes: boolean, audio: boolean, links: number): {link: string; embed: string; poster: string} {
  const base = linkRidBase(mediaCount, notes, audio) + links;
  return {link: `rId${base}`, embed: `rId${base + 1}`, poster: `rId${base + 2}`};
}
function videoPicXml(video: PptxVideo, id: number, cx: number, cy: number, rids: {link: string; embed: string; poster: string}): string {
  return `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${xmlEsc(video.name || 'Programme video')}"><a:hlinkClick r:id="" action="ppaction://media"/></p:cNvPr>` +
    `<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr><a:videoFile r:link="${rids.link}"/>` +
    `<p:extLst><p:ext uri="${P14_MEDIA_EXT_URI}"><p14:media xmlns:p14="${P14_NS}" r:embed="${rids.embed}"/></p:ext></p:extLst></p:nvPr></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${rids.poster}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${xfrmXml({x:0,y:0,cx,cy})}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}
function videoNodeXml(id: number, spid: number, video: PptxVideo): string {
  return `<p:video><p:cMediaNode vol="${video.muted ? 0 : 100000}"><p:cTn id="${id}" fill="hold" display="0"${video.loop ? ' repeatCount="indefinite"' : ''}>` +
    `<p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cMediaNode></p:video>`;
}

// Media file names are unique across the whole deck (slide#_media#) to avoid
// collisions in ppt/media; slideRels targets them by the same name. Layout media get
// their own `limage` prefix so a layout's logo can never collide with slide media.
const mediaName = (slideIdx: number, mediaIdx: number, ext: string): string => `image${slideIdx + 1}_${mediaIdx + 1}.${ext}`;
const layoutMediaName = (layoutIdx: number, mediaIdx: number, ext: string): string => `limage${layoutIdx + 1}_${mediaIdx + 1}.${ext}`;
/** A slide's narration part. One per slide, so a re-export can never collide. */
const audioName = (slideIdx: number, ext: string): string => `audio${slideIdx + 1}.${ext}`;
/** The speaker poster every narrated slide's blipFill points at - one part per deck. */
const AUDIO_ICON_NAME = 'audioIcon.png';

// The base rId for a slide's first slide-jump link relationship: past the layout (rId1),
// the media (rId2…), the notesSlide (one more, when present), and the audio clip's three
// (when the slide is narrated).
const linkRidBase = (mediaCount: number, hasNotes: boolean, hasAudio = false): number =>
  audioRidBase(mediaCount, hasNotes) + (hasAudio ? AUDIO_RELS : 0);

// Unique, sorted 0-based slide-jump targets referenced by a slide's TEXT runs (the agenda
// ToC case). One slide→slide relationship is emitted per target.
function collectLinkTargets(slide: PptxSlide): number[] {
  const set = new Set<number>();
  for (const s of slide.shapes) {
    if (s.kind !== 'text') continue;
    for (const p of s.paras) for (const r of p.runs) if (typeof r.linkSlide === 'number' && Number.isFinite(r.linkSlide)) set.add(Math.trunc(r.linkSlide));
  }
  return [...set].sort((a, b) => a - b);
}

// slide rels: rId1 → layout, then one relationship per media entry (rId2, rId3, …), then,
// only when the slide carries a note, the notesSlide, then the audio clip's three (only
// when the slide is narrated), then any slide-jump links (past all the above). A
// slide→slide relationship targets `slideM.xml` in the same folder.
function slideRelsXml(slideIdx: number, media: PptxMedia[], hasNotes = false, linkTargets: readonly number[] = [], layoutIdx = 0, audio?: PptxAudio, video?: PptxVideo): string {
  let rels = `<Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout${layoutIdx + 1}.xml"/>`;
  media.forEach((m, i) => { rels += `<Relationship Id="${mediaRid(i)}" Type="${REL}/image" Target="../media/${mediaName(slideIdx, i, m.ext)}"/>`; });
  if (hasNotes) rels += `<Relationship Id="rId${media.length + 2}" Type="${REL}/notesSlide" Target="../notesSlides/notesSlide${slideIdx + 1}.xml"/>`;
  if (audio) {
    const rid = audioRids(media.length, hasNotes);
    const target = `../media/${audioName(slideIdx, audio.ext)}`;
    // Same part, two relationship types - see the audio part family notes above.
    rels += `<Relationship Id="${rid.link}" Type="${REL}/audio" Target="${target}"/>`;
    rels += `<Relationship Id="${rid.embed}" Type="${REL}/media" Target="${target}"/>`;
    rels += `<Relationship Id="${rid.icon}" Type="${REL}/image" Target="../media/${AUDIO_ICON_NAME}"/>`;
  }
  if (video) {
    const rids = videoRids(media.length, hasNotes, !!audio, linkTargets.length);
    rels += `<Relationship Id="${rids.link}" Type="${REL}/video" Target="../media/video${slideIdx + 1}.mp4"/>`;
    rels += `<Relationship Id="${rids.embed}" Type="http://schemas.microsoft.com/office/2007/relationships/media" Target="../media/video${slideIdx + 1}.mp4"/>`;
    rels += `<Relationship Id="${rids.poster}" Type="${REL}/image" Target="../media/video${slideIdx + 1}.png"/>`;
  }
  const base = linkRidBase(media.length, hasNotes, !!audio);
  linkTargets.forEach((t, k) => { rels += `<Relationship Id="rId${base + k}" Type="${REL}/slide" Target="slide${t + 1}.xml"/>`; });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${PKG_REL_NS}">${rels}</Relationships>`;
}

// ─── speaker notes ──────────────────────────────────────────────────────────────
// The slide→notesSlide relationship above is what binds a note to its slide; the
// notesSlide relates back to that slide and to the notes master. ECMA-376 section 13.3.5
// lists the back-relationship as permitted rather than required. But every real
// producer emits it (round-trip one of these decks through LibreOffice and it adds
// the rel back), so match the convention rather than hand PowerPoint a part shape it
// sees from nobody else. The note text must live in the `body` placeholder:
// that ph, matched by type+idx to the master's, is what PowerPoint's Notes pane
// reads. A bare text box would render on the notes page but leave the pane empty.
function notesSlideXml(notes: string): string {
  const paras = notesParagraphsXml(notes);
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">` +
    `<p:cSld><p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>` +
    `<p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/>` +
    `<p:txBody><a:bodyPr/><a:lstStyle/>${paras || '<a:p/>'}</p:txBody></p:sp>` +
    `</p:spTree></p:cSld>` +
    `<p:clrMapOvr><a:overrideClrMapping bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/></p:clrMapOvr>` +
    `</p:notes>`
  );
}

// A note's paragraphs (plan 291 M4): a blank line separates two paragraphs, and a
// single newline is a line break (`a:br`) inside one, so a source note whose
// paragraph was broken by a:br comes back as that one paragraph. A line holding only
// no-break spaces (U+00A0) is an empty line inside a paragraph: it is written as two
// a:br in a row with no run, the form a source note's blank line inside a paragraph
// has, so that blank line survives a round trip.
function notesParagraphsXml(notes: string): string {
  const emptyInside = (line: string): boolean => line.length > 0 && /^[\u00a0 \t]*$/.test(line) && line.includes('\u00a0');
  const run = (line: string): string => (emptyInside(line) ? '' : `<a:r><a:rPr lang="en-US" dirty="0"/><a:t>${xmlEsc(line)}</a:t></a:r>`);
  const br = '<a:br><a:rPr lang="en-US" dirty="0"/></a:br>';
  // A line scan, not an end-anchored regex: a note is open-ended input, and a pattern
  // like `(?:\n[ \t]*)+$` retries at every newline of a long blank run (quadratic).
  const lines = notes.replace(/\r\n?/g, '\n').split('\n');
  const blank = (line: string): boolean => {
    for (let i = 0; i < line.length; i++) if (line[i] !== ' ' && line[i] !== '\t') return false;
    return true;
  };
  // Blank lines off both ends; a blank last line stays only when it is the one line left.
  let start = 0;
  while (start < lines.length - 1 && blank(lines[start]!)) start++;
  let end = lines.length;
  while (end - 1 > start && blank(lines[end - 1]!)) end--;
  // Inside, a run of blank lines ends one paragraph and starts the next.
  const paras: string[][] = [[]];
  for (let i = start; i < end; i++) {
    const line = lines[i]!;
    if (end - start > 1 && blank(line)) {
      if (paras[paras.length - 1]!.length) paras.push([]);
    } else {
      paras[paras.length - 1]!.push(line);
    }
  }
  return paras.map(para => `<a:p>${para.map(run).join(br)}</a:p>`).join('');
}

// notesSlide rels: rId1 → the slide it annotates, rId2 → the shared notes master.
function notesSlideRelsXml(slideIdx: number): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${PKG_REL_NS}">` +
    `<Relationship Id="rId1" Type="${REL}/slide" Target="../slides/slide${slideIdx + 1}.xml"/>` +
    `<Relationship Id="rId2" Type="${REL}/notesMaster" Target="../notesMasters/notesMaster1.xml"/>` +
    `</Relationships>`;
}

// One master shared by every notesSlide, carrying the `body` ph the notes inherit
// from. Sized off the deck's own notesSz (page = notesH × notesW, see
// presentationXml) so the placeholder stays inside the page: notes text in the
// lower half, where the master's slide image would sit above it.
function notesMasterXml(notesW: number, notesH: number): string {
  const x = Math.round(notesW * 0.1), cx = Math.round(notesW * 0.8);
  const y = Math.round(notesH * 0.5), cy = Math.round(notesH * 0.4);
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<p:notesMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">` +
    `<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>` +
    `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes Placeholder"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>` +
    `<p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr>` +
    `<p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>` +
    `<p:txBody><a:bodyPr/><a:lstStyle/><a:p/></p:txBody></p:sp>` +
    `</p:spTree></p:cSld>` +
    `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
    `</p:notesMaster>`
  );
}

// Third namespace/rels trap: a theme part is 1:1 with a master. Every real deck
// gives each slideMaster/notesMaster its OWN theme part, never a shared one, and
// pointing a notesMaster at the slideMaster's theme1 is a known PowerPoint repair
// trigger. So the notes master gets theme2.xml (same content as theme1).
const notesMasterRels =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${PKG_REL_NS}">` +
  `<Relationship Id="rId1" Type="${REL}/theme" Target="../theme/theme2.xml"/></Relationships>`;

// notesMasterIdLst is NOT free-floating: CT_Presentation is an xsd:sequence, so it
// must sit between sldMasterIdLst and sldIdLst. Emitting it after sldIdLst (where
// it reads more naturally) makes the part schema-invalid → PowerPoint repairs.
function presentationXml(n: number, emuW: number, emuH: number, hasAnyNotes = false): string {
  let sldIds = '';
  for (let i = 0; i < n; i++) sldIds += `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`;
  const notesMasterIdLst = hasAnyNotes ? `<p:notesMasterIdLst><p:notesMasterId r:id="rId${n + 3}"/></p:notesMasterIdLst>` : '';
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">` +
    `<p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
    notesMasterIdLst +
    `<p:sldIdLst>${sldIds}</p:sldIdLst>` +
    `<p:sldSz cx="${emuW}" cy="${emuH}"/><p:notesSz cx="${emuH}" cy="${emuW}"/>` +
    `</p:presentation>`
  );
}

function presentationRelsXml(n: number, hasAnyNotes = false): string {
  let rels = `<Relationship Id="rId1" Type="${REL}/slideMaster" Target="slideMasters/slideMaster1.xml"/>`;
  for (let i = 0; i < n; i++) rels += `<Relationship Id="rId${i + 2}" Type="${REL}/slide" Target="slides/slide${i + 1}.xml"/>`;
  rels += `<Relationship Id="rId${n + 2}" Type="${REL}/theme" Target="theme/theme1.xml"/>`;
  if (hasAnyNotes) rels += `<Relationship Id="rId${n + 3}" Type="${REL}/notesMaster" Target="notesMasters/notesMaster1.xml"/>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${PKG_REL_NS}">${rels}</Relationships>`;
}

function contentTypesXml(n: number, exts: Set<string>, notedIdxs: readonly number[] = [], nLayouts = 1, audioExts: ReadonlySet<string> = new Set()): string {
  const defaults = [
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`,
    `<Default Extension="xml" ContentType="application/xml"/>`,
  ];
  for (const e of exts) defaults.push(`<Default Extension="${e}" ContentType="${MEDIA_CT[e as PptxMedia['ext']]}"/>`);
  // Audio Defaults come after the image ones, so a deck with no sound is byte-identical.
  for (const e of audioExts) defaults.push(`<Default Extension="${e}" ContentType="${AUDIO_CT[e as PptxAudio['ext']]}"/>`);
  let overrides =
    `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>` +
    `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>`;
  for (let i = 0; i < nLayouts; i++) overrides += `<Override PartName="/ppt/slideLayouts/slideLayout${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>`;
  overrides +=
    `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
    `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
    `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>`;
  for (let i = 0; i < n; i++) overrides += `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`;
  if (notedIdxs.length) {
    overrides += `<Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/>` +
      `<Override PartName="/ppt/theme/theme2.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>`;
    for (const i of notedIdxs) overrides += `<Override PartName="/ppt/notesSlides/notesSlide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`;
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="${CT}">${defaults.join('')}${overrides}</Types>`;
}

const ROOT_RELS =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
  `<Relationships xmlns="${PKG_REL_NS}">` +
  `<Relationship Id="rId1" Type="${REL}/officeDocument" Target="ppt/presentation.xml"/>` +
  // Core props ride the PACKAGE relationship namespace (OPC section 8.3.3.2) - the
  // officeDocument-prefixed type this used to write kept PowerPoint's Properties
  // dialog from seeing the part (plans/144 Wave 2 G6).
  `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>` +
  `<Relationship Id="rId3" Type="${REL}/extended-properties" Target="docProps/app.xml"/>` +
  `</Relationships>`;

// Master txStyles: what ph-bound text on slides ultimately inherits through the
// layout→master chain (outline view, Reset Slide, theme-font substitution). Emitted
// only when a layout gallery is present - a galleried deck is a template, a plain
// deck stays byte-identical to the pre-layouts output. +mj-lt/+mn-lt defer to the
// theme fontScheme, so re-theming in PowerPoint re-fonts the deck.
const MASTER_TX_STYLES =
  `<p:txStyles>` +
  `<p:titleStyle><a:lvl1pPr algn="l"><a:defRPr sz="2800"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/></a:defRPr></a:lvl1pPr></p:titleStyle>` +
  `<p:bodyStyle><a:lvl1pPr><a:defRPr sz="1800"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr></p:bodyStyle>` +
  `<p:otherStyle><a:defPPr><a:defRPr lang="en-US"/></a:defPPr></p:otherStyle>` +
  `</p:txStyles>`;

function slideMasterXml(nLayouts = 1, withTxStyles = false): string {
  let layoutIds = '';
  for (let i = 0; i < nLayouts; i++) layoutIds += `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">` +
    `<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>` +
    `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
    `<p:sldLayoutIdLst>${layoutIds}</p:sldLayoutIdLst>` +
    (withTxStyles ? MASTER_TX_STYLES : '') +
    `</p:sldMaster>`
  );
}
function slideMasterRelsXml(nLayouts = 1): string {
  let rels = '';
  for (let i = 0; i < nLayouts; i++) rels += `<Relationship Id="rId${i + 1}" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout${i + 1}.xml"/>`;
  rels += `<Relationship Id="rId${nLayouts + 1}" Type="${REL}/theme" Target="../theme/theme1.xml"/>`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${PKG_REL_NS}">${rels}</Relationships>`;
}

// A layout placeholder: <p:sp> with the ph binding, its geometry, the role text style
// as a lvl1pPr lstStyle (what bound slide text inherits), and the prompt as literal
// layout text (visible in layout view; slides show PowerPoint's own prompts).
function layoutPlaceholderXml(ph: PptxPlaceholder, id: number): string {
  const bind = phXml(ph);
  if (!bind) return '';
  const st = ph.style ?? {};
  const defRPr = `<a:defRPr sz="${clampInt((st.sizePt ?? 18) * 100, 100, 400000)}">` +
    (st.color ? `<a:solidFill>${clr(st.color)}</a:solidFill>` : '') +
    faceXml(st.font) +
    `</a:defRPr>`;
  // buNone before defRPr (CT_TextParagraphProperties child order).
  const lvl1 = `<a:lvl1pPr${st.align ? ` algn="${st.align}"` : ''}>${st.bullet ? '' : '<a:buNone/>'}${defRPr}</a:lvl1pPr>`;
  const prompt = ph.prompt
    ? `<a:p><a:r><a:rPr lang="en-US" dirty="0"/><a:t>${xmlEsc(ph.prompt)}</a:t></a:r></a:p>` : `<a:p/>`;
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="ph${id}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${bind}</p:nvPr></p:nvSpPr>` +
    `<p:spPr>${xfrmXml(ph)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>` +
    `<p:txBody><a:bodyPr anchor="${ph.anchor ?? 't'}"/><a:lstStyle>${lvl1}</a:lstStyle>${prompt}</p:txBody></p:sp>`;
}

function slideLayoutXml(layout?: PptxLayout): string {
  if (!layout) {
    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
      `<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank" preserve="1">` +
      `<p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>` +
      `<p:clrMapOvr><a:overrideClrMapping bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/></p:clrMapOvr>` +
      `</p:sldLayout>`
    );
  }
  let id = 1;
  const bg = layout.bg ? `<p:bg><p:bgPr>${fillXml(layout.bg)}<a:effectLst/></p:bgPr></p:bg>` : '';
  // Furniture below, placeholders on top.
  const shapes = (layout.shapes ?? []).map(s => shapeXml(s, ++id)).join('');
  const phs = (layout.placeholders ?? []).map(p => layoutPlaceholderXml(p, ++id)).join('');
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" preserve="1">` +
    `<p:cSld name="${xmlEsc(layout.name || 'Layout')}">${bg}<p:spTree>` +
    `<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>` +
    shapes + phs +
    `</p:spTree></p:cSld>` +
    `<p:clrMapOvr><a:overrideClrMapping bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/></p:clrMapOvr>` +
    `</p:sldLayout>`
  );
}
// Layout rels: rId1 → master, then media (rId2…), the same rId base as slides, so
// picXml's mediaRid works unchanged for layout furniture.
function slideLayoutRelsXml(layout?: PptxLayout, layoutIdx = 0): string {
  let rels = `<Relationship Id="rId1" Type="${REL}/slideMaster" Target="../slideMasters/slideMaster1.xml"/>`;
  (layout?.media ?? []).forEach((m, i) => { rels += `<Relationship Id="${mediaRid(i)}" Type="${REL}/image" Target="../media/${layoutMediaName(layoutIdx, i, m.ext)}"/>`; });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="${PKG_REL_NS}">${rels}</Relationships>`;
}

// Default scheme = the blank brand's spectrum AS IT STOOD AT 1.56 (blue/green/amber at
// oklch(65% .12 h), hlink = primary ramp step 4). FROZEN: this is the fallback baked into
// every deck exported without a caller theme, so it is an interop default, not a live
// brand colour. pptx.test.ts pins theme1 byte-for-byte. It deliberately did NOT follow
// lolly-start's move to the Harmony palette. A caller-supplied PptxTheme (values the shell
// resolved from the active brand's tokens) overrides any field, which is how a Harmony-era
// deck actually gets its colours; the engine itself never reads a brand pack. hexNorm
// strips '#' and normalises to 6 upper.
const THEME_DEFAULT_COLORS: Required<NonNullable<PptxTheme['colors']>> = {
  dk1: '000000', lt1: 'FFFFFF', dk2: '44546A', lt2: 'E7E6E6',
  accent1: '5194D5', accent2: '4DA46B', accent3: 'B28727', accent4: 'EFEFEF',
  accent5: 'A0A0A0', accent6: '6B7280', hlink: '336699', folHlink: '6B7280',
};
const hexNorm = (v: string): string => v.replace('#', '').slice(0, 6).toUpperCase().padStart(6, '0');

function themeXml(theme?: PptxTheme): string {
  const col = { ...THEME_DEFAULT_COLORS };
  if (theme?.colors)
    for (const k of Object.keys(col) as Array<keyof typeof col>) {
      const v = theme.colors[k];
      if (v) col[k] = hexNorm(v);
    }
  const name = xmlEsc(theme?.name ?? 'Lolly');
  const majorFace = xmlEsc(theme?.fonts?.major ?? 'Calibri');
  const minorFace = xmlEsc(theme?.fonts?.minor ?? 'Calibri');
  const c = (n: string, hex: string) => `<a:${n}><a:srgbClr val="${hex}"/></a:${n}>`;
  const fontLst = (face: string) => `<a:latin typeface="${face}"/><a:ea typeface="${face}"/><a:cs typeface="${face}"/>`;
  const three = (inner: string) => inner + inner + inner;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
    `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${name}"><a:themeElements>` +
    `<a:clrScheme name="${name}">` + c('dk1', col.dk1) + c('lt1', col.lt1) + c('dk2', col.dk2) + c('lt2', col.lt2) +
    c('accent1', col.accent1) + c('accent2', col.accent2) + c('accent3', col.accent3) + c('accent4', col.accent4) +
    c('accent5', col.accent5) + c('accent6', col.accent6) + c('hlink', col.hlink) + c('folHlink', col.folHlink) + `</a:clrScheme>` +
    `<a:fontScheme name="${name}"><a:majorFont>${fontLst(majorFace)}</a:majorFont><a:minorFont>${fontLst(minorFace)}</a:minorFont></a:fontScheme>` +
    `<a:fmtScheme name="${name}">` +
    `<a:fillStyleLst>${three('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>')}</a:fillStyleLst>` +
    `<a:lnStyleLst>${three('<a:ln><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>')}</a:lnStyleLst>` +
    `<a:effectStyleLst>${three('<a:effectStyle><a:effectLst/></a:effectStyle>')}</a:effectStyleLst>` +
    `<a:bgFillStyleLst>${three('<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>')}</a:bgFillStyleLst>` +
    `</a:fmtScheme></a:themeElements></a:theme>`
  );
}

// docProps/core.xml comes from the shared OOXML writer (ooxml-props.ts) so the
// authorship fields stay identical across pptx and docx output.
const appPropsXml = (n: number): string =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n` +
  `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Lolly</Application><Slides>${n}</Slides><PresentationFormat>Custom</PresentationFormat></Properties>`;

/**
 * Build the full PPTX part tree from per-slide shapes + media. Returns a map of
 * archive path → bytes/string; the shell zips it with fflate.
 *
 * The notes parts (notesSlides + the shared notesMaster and its theme) are emitted
 * ONLY for slides carrying a non-blank `notes`; a deck with no notes anywhere is
 * byte-for-byte what it was before speaker notes existed. The same holds for the audio
 * part family (plans/180): no `audio` on any slide and the output is exactly what this
 * builder wrote before narration existed, down to the content-type Defaults.
 */
export function buildPptxParts(slides: PptxSlide[], opts: PptxBuildOpts = {}): Record<string, string | Uint8Array> {
  if (!slides.length) throw new Error('buildPptxParts: at least one slide is required');
  const emuW = Math.max(1, Math.round(opts.emuW ?? 1280 * EMU_PER_PX));
  const emuH = Math.max(1, Math.round(opts.emuH ?? 720 * EMU_PER_PX));
  const n = slides.length;
  // The layout gallery: absent/empty → the single blank layout (pre-layouts bytes).
  const layouts = opts.layouts && opts.layouts.length ? opts.layouts : null;
  const nLayouts = layouts ? layouts.length : 1;
  const exts = new Set<string>();
  for (const s of slides) for (const m of s.media) exts.add(m.ext);
  if (layouts) for (const L of layouts) for (const m of L.media ?? []) exts.add(m.ext);
  // Narration (plans/180): the sound extensions get their own Defaults, and the shared
  // speaker poster means a narrated deck always declares png even with no image on it.
  const audioExts = new Set<string>();
  for (const s of slides) { const a = audioOf(s); if (a) audioExts.add(a.ext); }
  const hasAnyAudio = audioExts.size > 0;
  const hasAnyVideo = slides.some(s => !!s.video);
  if (hasAnyAudio || hasAnyVideo) exts.add('png');
  for (const s of slides) if (s.video && (s.video.ext !== 'mp4' || !s.video.bytes.length || !s.video.poster.length || !Number.isFinite(s.video.durationMs) || s.video.durationMs <= 0)) throw new Error('PowerPoint video requires MP4 bytes, a PNG poster and a positive duration.');
  const now = opts.now ?? '2026-01-01T00:00:00Z';
  // Slide indices that actually carry a note. This drives every notes part below.
  const noted = slides.map((s, i) => ({ i, notes: (s.notes ?? '').trim() })).filter(x => x.notes !== '');
  const hasAnyNotes = noted.length > 0;

  const parts: Record<string, string | Uint8Array> = {
    '[Content_Types].xml': contentTypesXml(n, exts, noted.map(x => x.i), nLayouts, audioExts).replace('<Override ', (hasAnyVideo ? '<Default Extension="mp4" ContentType="video/mp4"/>' : '') + '<Override '),
    '_rels/.rels': ROOT_RELS,
    'ppt/presentation.xml': presentationXml(n, emuW, emuH, hasAnyNotes),
    'ppt/_rels/presentation.xml.rels': presentationRelsXml(n, hasAnyNotes),
    'ppt/slideMasters/slideMaster1.xml': slideMasterXml(nLayouts, !!layouts),
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': slideMasterRelsXml(nLayouts),
  };
  // Layout parts sit here (between master and theme) so the no-layouts part order is
  // exactly what it was before the gallery existed.
  if (layouts) {
    layouts.forEach((L, li) => {
      parts[`ppt/slideLayouts/slideLayout${li + 1}.xml`] = slideLayoutXml(L);
      parts[`ppt/slideLayouts/_rels/slideLayout${li + 1}.xml.rels`] = slideLayoutRelsXml(L, li);
      (L.media ?? []).forEach((m, j) => { parts[`ppt/media/${layoutMediaName(li, j, m.ext)}`] = m.bytes; });
    });
  } else {
    parts['ppt/slideLayouts/slideLayout1.xml'] = slideLayoutXml();
    parts['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = slideLayoutRelsXml();
  }
  parts['ppt/theme/theme1.xml'] = themeXml(opts.theme);
  parts['docProps/core.xml'] = corePropsXml(opts.meta, now, 'Presentation');
  parts['docProps/app.xml'] = appPropsXml(n);
  if (hasAnyAudio) parts[`ppt/media/${AUDIO_ICON_NAME}`] = AUDIO_ICON_PNG;
  slides.forEach((slide, i) => {
    const hasNotes = (slide.notes ?? '').trim() !== '';
    const clip = audioOf(slide);
    const targets = collectLinkTargets(slide);
    // Wire this slide's linkSlide targets → their relationship ids for the run serializer,
    // then clear it so a later slide can't inherit a stale map.
    if (targets.length) {
      const base = linkRidBase(slide.media.length, hasNotes, !!clip);
      const map = new Map(targets.map((t, k) => [t, `rId${base + k}`] as const));
      slideLinkRid = t => map.get(t);
    }
    const layoutIdx = clampInt(finInt(slide.layout ?? 0), 0, nLayouts - 1);
    parts[`ppt/slides/slide${i + 1}.xml`] = slideXml(slide, emuW, emuH);
    slideLinkRid = null;
    parts[`ppt/slides/_rels/slide${i + 1}.xml.rels`] = slideRelsXml(i, slide.media, hasNotes, targets, layoutIdx, clip, slide.video);
    slide.media.forEach((m, j) => { parts[`ppt/media/${mediaName(i, j, m.ext)}`] = m.bytes; });
    if (slide.video) {
      parts[`ppt/media/video${i + 1}.mp4`] = slide.video.bytes;
      parts[`ppt/media/video${i + 1}.png`] = slide.video.poster;
    }
    // The narration bytes go in exactly as supplied - never re-encoded, because the
    // synthetic-voice credential lives inside them (plans/180 section 7).
    if (clip) parts[`ppt/media/${audioName(i, clip.ext)}`] = clip.bytes;
  });
  if (hasAnyNotes) {
    // Notes page = the deck's notesSz (presentationXml swaps the slide's axes).
    parts['ppt/notesMasters/notesMaster1.xml'] = notesMasterXml(emuH, emuW);
    parts['ppt/notesMasters/_rels/notesMaster1.xml.rels'] = notesMasterRels;
    parts['ppt/theme/theme2.xml'] = themeXml(opts.theme);
    for (const { i, notes } of noted) {
      parts[`ppt/notesSlides/notesSlide${i + 1}.xml`] = notesSlideXml(notes);
      parts[`ppt/notesSlides/_rels/notesSlide${i + 1}.xml.rels`] = notesSlideRelsXml(i);
    }
  }
  return parts;
}
