// SPDX-License-Identifier: MPL-2.0
/**
 * Vector artwork detection - find the logos on a page full of shapes.
 *
 * Most logos in a PDF are not images. They are what they were in Illustrator: a
 * group of filled and stroked paths. Extracting them as SVG gives an asset that
 * scales to any size. The alternative is a blurry screenshot of the same logo.
 * That makes vector artwork the most valuable thing on the page. It is also the
 * hardest to pick out, because the page is full of vector shapes that are not
 * artwork at all.
 *
 * The interpreter returns one flat, paint-ordered list. In that list a logo's
 * petals, a table's cell borders, a hairline rule, a grey callout panel and a
 * redaction bar are structurally identical: `kind:'box'` with a `shape`, or a
 * node carrying a baked `_vectorPath`. Nothing marks which is which. This module
 * tells them apart.
 *
 * ### Why grouping alone does not work
 *
 * `PdfNode.group` looks like the answer. The interpreter already resolves OCG
 * layers, form XObjects and `q…Q` frames into it. For Illustrator-placed art it
 * usually is the answer, because such a logo arrives as one form XObject.
 *
 * But "usually" is not "always". A generator that draws paths straight onto the
 * page with no wrapping frame produces artwork with no group at all. This was
 * verified against a real generated file, where a three-path mark came back
 * entirely ungrouped. So `group` is used as a strong hint when present, never
 * as a requirement. Spatial clustering catches the rest.
 *
 * ### The bias
 *
 * The detector is biased toward missing artwork rather than inventing it. A
 * missed logo is a gap the user can see and work around. A "logo" that is
 * really the page's table borders looks extractable, downloads, and turns out
 * to be junk. That teaches the user not to trust the feature at all. Every
 * threshold here is set to refuse when unsure.
 *
 * ### Kinds and clean marks (plan 380)
 *
 * Each accepted cluster also gets a kind and a score. Only a `logo` is offered
 * as a logo; a table, a paragraph set in outlines, a panel around text and any
 * other drawing are still listed, as what they are. The score adds for a cluster
 * repeated across pages ({@link settleArtwork}) and subtracts for one that body
 * text runs into; a repeat makes a logo only of a drawing. Neither changes which clusters are found, so every other
 * reader of `findVectorArtwork` keeps its marks.
 *
 * {@link cleanMarkNodes} chooses what a lifted mark draws: its own members, any
 * shape wholly inside its box and text anchored inside its box. The page
 * rectangle, a photograph under the mark and a paragraph to its side stay out.
 */

import type { PdfNode, PdfPaintSource } from './pdf-map.ts';
import { pdfNodeExtent } from './pdf-svg.ts';

// ── tunables ──────────────────────────────────────────────────────────────────

/** Shapes closer than this many points are part of the same mark. */
const CLUSTER_GAP = 6;
/**
 * …but a mark made of big shapes tolerates bigger internal gaps than one made of
 * small ones. The working gap scales with the typical shape on the page, so a
 * 200pt monogram whose counters sit 20pt apart stays one mark, while a row of
 * 8pt icons 20pt apart stays several.
 */
const GAP_FACTOR = 0.4;
/** …clamped, so a page of sparse decoration cannot collapse into one blob. */
const MAX_CLUSTER_GAP = 48;
/**
 * How far a shared group may reach to REJOIN two proximity clusters, as a
 * multiple of the smaller cluster's diagonal.
 *
 * A group is a hint, not an instruction. An Illustrator OCG layer ("Layer 1")
 * routinely contains every graphic on the page, so honouring it unconditionally
 * merges a header logo with an unrelated footer mark into one useless asset.
 * Gating the rejoin on proximity keeps the case where the group is genuinely
 * useful: a symbol and its wordmark placed as one form XObject, side by side.
 * It still refuses the page-spanning layer.
 */
const GROUP_REACH = 1.5;
/** A mark needs at least this many shapes - one shape is a rule or a panel. */
const MIN_SHAPES = 2;
/** Thinner than this in either axis is a rule, an underline or a table border. */
const MIN_SIDE = 8;
/** Wider than this fraction of the page is a background, not a mark. */
const MAX_PAGE_FRACTION = 0.55;
/**
 * A plain rectangle covering more than this fraction of the page is a PANEL - the
 * slide's ground, a card, a photo placeholder - and takes no part in clustering.
 *
 * It is refused as a mark either way (MAX_PAGE_FRACTION below); the point of
 * refusing it EARLIER is that a ground overlaps every shape on the page, so with
 * it in the pool proximity glued a whole slide into one cluster and that one
 * cluster was then refused as a background - a deck with a full-bleed fill on
 * every slide yielded zero marks, its logo included (measured on a real
 * Google Slides export, 2026-09-02). Plain rectangles only: a curved shape that
 * big is artwork, and belongs in the pool.
 */
const PANEL_FRACTION = 0.2;
/** A plain rectangle spanning more than this fraction of the page's long side is a
 *  rule or a banner bar, and is likewise kept out of the pool - for the same reason. */
const BAR_SPAN = 0.8;
/** Longer:shorter beyond this is a bar, not a mark. */
const MAX_ASPECT = 12;
/** Guard against a pathological page turning into thousands of candidates. */
export const PDF_ARTWORK_MAX_NODES = 4_000;
export const PDF_ARTWORK_MAX_CANDIDATES = 60;

/** What a cluster is (plan 380). Only a `logo` is offered as a logo. */
export const ARTWORK_KINDS = ['logo', 'table', 'outlined-text', 'panel', 'drawing'] as const;
export type ArtworkKind = (typeof ARTWORK_KINDS)[number];

/** A curved or angled cluster at or above this score is a logo; below it, a drawing. */
export const ARTWORK_LOGO_SCORE = 0.5;
/** A drawing found on at least this many pages is a logo. A table, outlined text and a panel keep their kind. */
export const ARTWORK_REPEAT_PAGES = 3;
/** The score a cluster starts from once the finder has accepted the cluster. */
const BASE_SCORE = 0.6;
const CURVED_BONUS = 0.15;
const ANGLED_BONUS = 0.05;
const GROUP_BONUS = 0.05;
/** Each further page a cluster is found on adds this much, up to REPEAT_MAX_STEPS pages. */
const REPEAT_STEP = 0.1;
const REPEAT_MAX_STEPS = 3;
/** Body text running into a cluster: a chart, a diagram or an inline icon. */
const BODY_TEXT_PENALTY = 0.3;
/** How close body text must come to a cluster to touch it, in points. */
const TOUCH_GAP = 4;
/** A run is body text when its size is within this fraction of the page's commonest size… */
const BODY_SIZE_TOLERANCE = 0.2;
/** …and it holds at least this many words. */
const BODY_MIN_WORDS = 3;
/** A cluster over this share of the page reads as an illustration. */
const LARGE_FRACTION = 0.25;
const LARGE_PENALTY = 0.2;
const MANY_SHAPES = 150;
const MANY_SHAPES_PENALTY = 0.15;
const MANY_FILLS = 6;
const MANY_FILLS_PENALTY = 0.1;
/** A panel's one shape covers at least this share of the cluster's box… */
const PANEL_COVER = 0.8;
/** …and holds at least this many words of live text. */
const PANEL_MIN_WORDS = 4;
/** Outlined text: row heights within this fraction of the median row (a line
 *  with no ascender or descender is about half the height of one with both)… */
const ROW_HEIGHT_TOLERANCE = 0.5;
/** …rows no further apart than this many row heights… */
const ROW_GAP_FACTOR = 1.5;
/** …no member taller than this many row heights… */
const GLYPH_HEIGHT_FACTOR = 1.6;
/** …and at least this many outlines in every row, and this many on average. */
const ROW_MIN_GLYPHS = 2;
const ROW_AVG_GLYPHS = 3;
/** …in at least this many widths, to the half point. */
const MIN_GLYPH_WIDTHS = 3;

export interface ArtworkRect { x: number; y: number; w: number; h: number }

export interface VectorArtwork {
  /** Indices into the input array, in PAINT order - the order they must re-draw. */
  indices: number[];
  /** Bounding box in the page's top-left y-down point space. */
  rect: ArtworkRect;
  /** Distinct fill colours, most-used first. Useful as a palette preview. */
  fills: string[];
  /** Beside each of `fills`, the print colour it was converted from, or null (plan 380). */
  fillSources: Array<PdfPaintSource | null>;
  /** The interpreter's group id, when the artwork carried one. */
  group?: string;
  /** Why this cluster was believed - shown in the UI and in test failures. */
  reason: string;
  /** What the cluster is on this page alone; {@link settleArtwork} counts repeats. */
  kind: ArtworkKind;
  /** 0 to 1 on this page alone, rounded to hundredths. */
  score: number;
  /** The reasons behind `kind`, in plain words. */
  why: string;
  /** Body text runs into the cluster. */
  touchesText: boolean;
}

// ── shape classification ──────────────────────────────────────────────────────

/**
 * Is this node vector paint at all?
 *
 * Text is excluded: a wordmark set in live type is a font problem, not a vector
 * one, and pulling it in would make every paragraph on the page a logo candidate.
 * Images are excluded because the Images pass already owns them.
 */
function isVectorPaint(n: PdfNode): boolean {
  if (!n || n.kind === 'text') return false;
  if (n._vectorPath) return true;
  // A filled primitive. `kind:'image'` nodes carrying _vectorPath are handled
  // above; a bare image node is a raster and belongs to the other pass.
  return n.kind === 'box' && !!(n.fill || n._vectorFill);
}

/** A curve in the baked path data. The interpreter emits only M/L/C/Z. */
const hasCurve = (n: PdfNode): boolean => /C/.test(String(n._vectorPath ?? ''));

/**
 * A shape that is *just* an axis-aligned rectangle.
 *
 * The single most useful negative signal on a page: rules, underlines, table
 * cell borders, background panels and redaction bars are all exactly this, and
 * essentially no logo is made only of them.
 */
function isPlainRect(n: PdfNode): boolean {
  if (n._vectorPath) return !hasCurve(n);
  return n.kind === 'box' && n.shape !== 'ellipse';
}

function fillOf(n: PdfNode): string {
  return String(n._vectorFill || n.fill || '');
}

// ── clustering ────────────────────────────────────────────────────────────────

function expand(r: ArtworkRect, by: number): ArtworkRect {
  return { x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 };
}

function overlaps(a: ArtworkRect, b: ArtworkRect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function union(a: ArtworkRect, b: ArtworkRect): ArtworkRect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

const diagonal = (r: ArtworkRect): number => Math.hypot(r.w, r.h);

/** Edge-to-edge gap between two boxes; 0 when they touch or overlap. */
function gapBetween(a: ArtworkRect, b: ArtworkRect): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return Math.hypot(dx, dy);
}

function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

/**
 * Cluster shapes into candidate marks.
 *
 * PROXIMITY decides the split. GROUP may only rejoin what proximity separated,
 * and only across a short reach. That ordering is the whole design. Doing it
 * the other way - group first, unconditionally - means one OCG layer covering
 * the page merges every graphic on it into a single candidate, which is
 * exactly the asset nobody wants. The case a group genuinely earns - a symbol
 * and its wordmark set as one form XObject a few points apart - is still
 * caught, because those shapes are close by construction.
 */
function cluster(items: Array<{ i: number; rect: ArtworkRect; group: string; plain: boolean }>): Array<{ idx: number[]; rect: ArtworkRect; group: string }> {
  const parent = items.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]!]!; i = parent[i]!; } return i; };
  const join = (a: number, b: number): void => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };

  // The working gap, scaled to the page's typical shape. Using the SHORT side
  // keeps a page of long thin rules from inflating it.
  const typical = median(items.map((it) => Math.min(it.rect.w, it.rect.h)));
  const gap = Math.min(MAX_CLUSTER_GAP, Math.max(CLUSTER_GAP, typical * GAP_FACTOR));

  // 1. Proximity - the primary structure.
  for (let i = 0; i < items.length; i++) {
    const a = expand(items[i]!.rect, gap);
    for (let j = i + 1; j < items.length; j++) {
      if (find(i) === find(j)) continue;
      if (overlaps(a, items[j]!.rect)) join(i, j);
    }
  }

  const collect = (): Map<number, { idx: number[]; rect: ArtworkRect; group: string; plain: boolean }> => {
    const m = new Map<number, { idx: number[]; rect: ArtworkRect; group: string; plain: boolean }>();
    for (let i = 0; i < items.length; i++) {
      const root = find(i);
      const it = items[i]!;
      const got = m.get(root);
      if (got) { got.idx.push(it.i); got.rect = union(got.rect, it.rect); got.group ||= it.group; got.plain &&= it.plain; }
      else m.set(root, { idx: [it.i], rect: it.rect, group: it.group, plain: it.plain });
    }
    return m;
  };

  // 2. Group rejoin, gated on proximity. Repeated until it stops changing, since
  //    merging A+B can bring the result within reach of C.
  for (let pass = 0; pass < 4; pass++) {
    const clusters = [...collect().entries()];
    const byGroup = new Map<string, Array<[number, ArtworkRect]>>();
    for (const [root, c] of clusters) {
      if (!c.group) continue;
      // A cluster that is nothing but plain rectangles is furniture - a placeholder
      // panel, a table, a rule - and does not become part of a mark because it shares
      // the page's group. Slide exporters wrap the WHOLE page in one q/Q frame, and by
      // this rejoin alone a logo swallowed the black text placeholder 200pt beneath
      // it (measured 2026-09-02). Two curved clusters in one group still rejoin.
      if (c.plain) continue;
      const list = byGroup.get(c.group);
      if (list) list.push([root, c.rect]);
      else byGroup.set(c.group, [[root, c.rect]]);
    }
    let merged = false;
    for (const list of byGroup.values()) {
      for (let a = 0; a < list.length; a++) {
        for (let b = a + 1; b < list.length; b++) {
          const [ra, rectA] = list[a]!;
          const [rb, rectB] = list[b]!;
          if (find(ra) === find(rb)) continue;
          const reach = Math.min(diagonal(rectA), diagonal(rectB)) * GROUP_REACH;
          if (gapBetween(rectA, rectB) <= Math.max(gap, reach)) { join(ra, rb); merged = true; }
        }
      }
    }
    if (!merged) break;
  }

  return [...collect().values()].map(({ idx, rect, group }) => ({ idx, rect, group }));
}

// ── the pass ──────────────────────────────────────────────────────────────────

export interface ArtworkOptions {
  width?: number;
  height?: number;
}

/**
 * Find the vector artwork on one page.
 *
 * `nodes` must be straight from `interpretPdfPage` - the returned `indices` are
 * positions in THAT array, and re-drawing them in that order is what reproduces
 * the mark (paint order is the z-order).
 *
 * Never throws; a page it cannot make sense of yields no candidates.
 */
export function findVectorArtwork(nodes: PdfNode[], opts: ArtworkOptions = {}): VectorArtwork[] {
  const out: VectorArtwork[] = [];
  if (!Array.isArray(nodes) || !nodes.length) return out;

  const pageArea = Math.max(1, (opts.width ?? 0) * (opts.height ?? 0));
  const pageLong = Math.max(opts.width ?? 0, opts.height ?? 0);

  const items: Array<{ i: number; rect: ArtworkRect; group: string; plain: boolean }> = [];
  const texts: PageTextRun[] = [];
  let hasRaster = false;
  // Bound INPUT visits, not merely accepted vector items: a page of millions of
  // non-vector nodes must not make the detector walk the whole hostile array.
  for (let i = 0; i < nodes.length && i < PDF_ARTWORK_MAX_NODES; i++) {
    const n = nodes[i]!;
    if (n?.kind === 'image' && !n._vectorPath) hasRaster = true;
    const run = textRun(n);
    if (run) texts.push(run);
    if (!isVectorPaint(n)) continue;
    const e = pdfNodeExtent(n);
    if (!e || !(e.w > 0) || !(e.h > 0)) continue;
    // Furniture that would glue the page together stays out of the pool: a ground,
    // a panel, a page-wide bar. Never a mark, so nothing is lost - and every real
    // mark on the slide keeps its own neighbourhood.
    if (isPlainRect(n)) {
      if (pageArea > 1 && (e.w * e.h) / pageArea > PANEL_FRACTION) continue;
      if (pageLong > 0 && Math.max(e.w, e.h) > pageLong * BAR_SPAN) continue;
    }
    items.push({ i, rect: { x: e.x, y: e.y, w: e.w, h: e.h }, group: String(n.group ?? ''), plain: isPlainRect(n) });
  }
  if (!items.length) return out;
  const rectOf = new Map(items.map((it): [number, ArtworkRect] => [it.i, it.rect]));
  const bodySize = commonestTextSize(texts);
  const body = texts.filter((t) => t.words >= BODY_MIN_WORDS && bodySize > 0
    && Math.abs(t.size - bodySize) <= bodySize * BODY_SIZE_TOLERANCE);
  const wholeRect = items.slice(1).reduce((acc, it) => union(acc, it.rect), items[0]!.rect);
  const totalOutlines = items.reduce((sum, it) => sum + outlineCount(nodes[it.i]!), 0);
  const pageIsArtwork = !hasRaster && body.length === 0
    && pageArea > 1 && (wholeRect.w * wholeRect.h) / pageArea > MAX_PAGE_FRACTION
    && totalOutlines >= MIN_SHAPES
    && texts.every((t) => overlaps(expand(wholeRect, TOUCH_GAP), t.box));
  if (items.length < MIN_SHAPES && !pageIsArtwork) return out;

  const rawClusters = cluster(items);
  const wholePageFallback = pageIsArtwork && (
    rawClusters.length === 1
    || rawClusters.some((c) => (c.rect.w * c.rect.h) / pageArea > MAX_PAGE_FRACTION)
  );
  const clusters = wholePageFallback && rawClusters.length > 1
    ? [{ idx: items.map((it) => it.i), rect: wholeRect, group: items.find((it) => it.group)?.group ?? '' }]
    : rawClusters;

  for (const c of clusters) {
    if (out.length >= PDF_ARTWORK_MAX_CANDIDATES) break;
    const members = c.idx.map((i) => nodes[i]!);
    const { rect } = c;
    const isWholePageMark = wholePageFallback && clusters.length === 1;

    // ── the refusals, each guarding a specific false positive ────────────────
    if (members.length < MIN_SHAPES && !(isWholePageMark && !members.every(isPlainRect))) continue; // a lone rule or panel
    if (rect.w < MIN_SIDE || rect.h < MIN_SIDE) continue;            // hairlines, underlines
    if (!isWholePageMark && pageArea > 1 && (rect.w * rect.h) / pageArea > MAX_PAGE_FRACTION) continue;  // a background
    const long = Math.max(rect.w, rect.h);
    const short = Math.max(1e-6, Math.min(rect.w, rect.h));
    if (long / short > MAX_ASPECT) continue;                         // a bar, a banner rule

    // The positive test. Table borders and rules are ALL plain rectangles, so a
    // cluster made only of those is furniture no matter how many pieces it has -
    // a 5x4 table is twenty perfectly aligned rectangles and would otherwise be
    // the most convincing "logo" on the page.
    const curved = members.some((n) => hasCurve(n) || n.shape === 'ellipse');
    const fillCounts = new Map<string, number>();
    for (const n of members) {
      const f = fillOf(n);
      if (f) fillCounts.set(f, (fillCounts.get(f) ?? 0) + 1);
    }
    const fills = [...fillCounts.entries()].sort((a, b) => b[1] - a[1]).map(([f]) => f);
    const fillSources = fills.map((f) => members.find((n) => n.fillSource && fillOf(n) === f)?.fillSource ?? null);
    const allRects = members.every(isPlainRect);

    let reason: string;
    if (curved) reason = 'curved shapes';
    else if (!allRects) reason = 'non-rectangular shapes';
    else if (fills.length >= 3) reason = 'a multi-colour arrangement of rectangles';
    else continue;   // rectangles in one or two colours: furniture
    if (c.group) reason += ', grouped in the document';

    const indices = [...c.idx].sort((a, b) => a - b);   // paint order
    const touchesText = body.some((t) => overlaps(expand(rect, TOUCH_GAP), t.box));
    let score = BASE_SCORE + (curved ? CURVED_BONUS : allRects ? 0 : ANGLED_BONUS) + (c.group ? GROUP_BONUS : 0);
    if (touchesText) score -= BODY_TEXT_PENALTY;
    if (!isWholePageMark && pageArea > 1 && (rect.w * rect.h) / pageArea > LARGE_FRACTION) score -= LARGE_PENALTY;
    if (members.length > MANY_SHAPES) score -= MANY_SHAPES_PENALTY;
    if (fills.length > MANY_FILLS) score -= MANY_FILLS_PENALTY;
    score = round2(score);

    const memberRects = indices.map((i) => rectOf.get(i)!);
    let kind: ArtworkKind;
    let why: string;
    if (allRects) { kind = 'table'; why = 'rectangles only, in a multi-colour arrangement'; }
    else if (fills.length === 1 && isOutlinedText(indices.map((i) => nodes[i]!), memberRects)) {
      kind = 'outlined-text'; why = 'rows of outlined letters in one colour';
    } else if (isPanel(indices.map((i) => nodes[i]!), memberRects, rect, texts)) {
      kind = 'panel'; why = 'one large shape around text';
    } else {
      kind = score >= ARTWORK_LOGO_SCORE ? 'logo' : 'drawing';
      why = touchesText ? `${reason}, touching body text` : reason;
    }

    out.push({
      indices,
      rect,
      fills,
      fillSources,
      ...(c.group ? { group: c.group } : {}),
      reason,
      kind,
      score,
      why,
      touchesText,
    });
  }

  // Biggest first - the page's main mark should lead.
  out.sort((a, b) => (b.rect.w * b.rect.h) - (a.rect.w * a.rect.h));
  return out;
}

// ── kinds (plan 380) ──────────────────────────────────────────────────────────

/** One run of live text on the page, as the kind tests read the run. */
interface PageTextRun {
  /** The run's own box: the interpreter's estimate, wide enough to test a touch. */
  box: ArtworkRect;
  /** Where the run starts: its left edge on its first baseline. */
  anchorX: number;
  anchorY: number;
  size: number;
  words: number;
}

/** Words counted no further than this: every test asks for a handful at most. */
const WORD_COUNT_CAP = 64;

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function textRun(n: PdfNode): PageTextRun | null {
  if (n?.kind !== 'text' || typeof n.text !== 'string') return null;
  if (!finite(n.x) || !finite(n.y) || !finite(n.w) || !finite(n.h)) return null;
  let words = 0;
  const word = /\S+/g;
  while (words < WORD_COUNT_CAP && word.exec(n.text)) words++;
  if (!words) return null;
  const size = finite(n.fontSize) && n.fontSize > 0 ? n.fontSize : 12;
  return {
    box: { x: n.x, y: n.y, w: Math.max(0, n.w), h: Math.max(0, n.h, size) },
    // pdf-svg places a run's first baseline at y + 0.8 of its size.
    anchorX: n.x, anchorY: n.y + size * 0.8, size, words,
  };
}

/** The size most of the page's words are set in, to the half point; 0 when the page has none. */
function commonestTextSize(texts: readonly PageTextRun[]): number {
  const weight = new Map<number, number>();
  for (const t of texts) {
    const size = Math.round(t.size * 2) / 2;
    weight.set(size, (weight.get(size) ?? 0) + t.words);
  }
  let best = 0;
  let most = 0;
  for (const [size, w] of weight) if (w > most || (w === most && size < best)) { best = size; most = w; }
  return best;
}

/** Separate outlines in a node: the subpaths of a baked path, or 1. Counted to a cap. */
function outlineCount(n: PdfNode): number {
  const d = String(n._vectorPath ?? '');
  let count = 0;
  for (let i = 0; i < d.length && count < 10_000; i++) if (d.charCodeAt(i) === 77) count++;   // 'M'
  return Math.max(1, count);
}

/**
 * Rows of small outlines in one colour and one height: a paragraph or a caption
 * whose letters were turned into shapes. Letters vary in width, which is what
 * tells a line of them from a grid of identical dots.
 */
function isOutlinedText(members: readonly PdfNode[], rects: readonly ArtworkRect[]): boolean {
  if (rects.length < ROW_MIN_GLYPHS * 2) return false;
  const order = rects.map((r, k) => ({ r, k })).sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x);
  const rows: Array<{ top: number; bottom: number; glyphs: number }> = [];
  for (const { r, k } of order) {
    const mid = r.y + r.h / 2;
    const row = rows.find((w) => mid >= w.top && mid <= w.bottom);
    const glyphs = outlineCount(members[k]!);
    if (row) { row.top = Math.min(row.top, r.y); row.bottom = Math.max(row.bottom, r.y + r.h); row.glyphs += glyphs; }
    else rows.push({ top: r.y, bottom: r.y + r.h, glyphs });
  }
  if (rows.length < 2) return false;
  rows.sort((a, b) => a.top - b.top);
  const m = median(rows.map((w) => w.bottom - w.top));
  if (!(m > 0)) return false;
  let glyphs = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const h = row.bottom - row.top;
    if (h < m * (1 - ROW_HEIGHT_TOLERANCE) || h > m * (1 + ROW_HEIGHT_TOLERANCE)) return false;
    if (row.glyphs < ROW_MIN_GLYPHS) return false;
    if (i > 0 && row.top - rows[i - 1]!.bottom > m * ROW_GAP_FACTOR) return false;
    glyphs += row.glyphs;
  }
  if (glyphs / rows.length < ROW_AVG_GLYPHS) return false;
  if (rects.some((r) => r.h > m * GLYPH_HEIGHT_FACTOR)) return false;
  return new Set(rects.map((r) => Math.round(r.w * 2) / 2)).size >= MIN_GLYPH_WIDTHS;
}

/**
 * One filled shape, painted first, that holds the whole cluster, with live words
 * set inside the shape. Painted first and filled is what tells a panel from a
 * chart whose trend line happens to span the bars.
 */
function isPanel(members: readonly PdfNode[], rects: readonly ArtworkRect[], rect: ArtworkRect, texts: readonly PageTextRun[]): boolean {
  const big = rects[0];
  const back = members[0];
  if (!big || !back || big.w * big.h < PANEL_COVER * rect.w * rect.h) return false;
  if (!(back._vectorPath ? back._vectorFill && back._vectorFill !== 'none' : back.fill || back._gradient)) return false;
  let words = 0;
  for (const t of texts) {
    if (!contains(big, t.anchorX, t.anchorY)) continue;
    words += t.words;
    if (words >= PANEL_MIN_WORDS) return true;
  }
  return false;
}

function contains(r: ArtworkRect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** `inner` lies wholly inside `outer`, to a hundredth of a point. */
function within(outer: ArtworkRect, inner: ArtworkRect): boolean {
  const e = 0.01;
  return inner.x >= outer.x - e && inner.y >= outer.y - e
    && inner.x + inner.w <= outer.x + outer.w + e && inner.y + inner.h <= outer.y + outer.h + e;
}

const round2 = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;

/**
 * A page's kind and score, once the pages a cluster was found on are counted.
 * A repeat adds to the score of every kind. Only a curved or angled cluster
 * (a logo or a drawing on its page) is judged again: one on
 * {@link ARTWORK_REPEAT_PAGES} pages or more is a logo. A table, outlined text
 * and a panel keep their kind however often they repeat, so a running header
 * stays what it is. `pages` below 2 changes nothing.
 */
export function settleArtwork(
  art: Pick<VectorArtwork, 'kind' | 'score' | 'why'>,
  pages = 1,
): { kind: ArtworkKind; score: number; why: string } {
  const seen = finite(pages) && pages > 1 ? Math.floor(pages) : 1;
  const score = round2(art.score + REPEAT_STEP * Math.min(REPEAT_MAX_STEPS, seen - 1));
  let kind = art.kind;
  if (kind === 'logo' || kind === 'drawing') kind = score >= ARTWORK_LOGO_SCORE || seen >= ARTWORK_REPEAT_PAGES ? 'logo' : 'drawing';
  return { kind, score, why: seen > 1 ? `${art.why}, on ${seen} pages` : art.why };
}

// ── clean marks (plan 380) ────────────────────────────────────────────────────

/** What one lifted mark draws, and what it leaves out. */
export interface CleanMark {
  /** Node indices to draw, in paint order: the members, every shape wholly inside
   *  the box, and text anchored inside the box. */
  draw: number[];
  /** The flat colour painted under the whole mark, reported and not drawn. Absent
   *  when nothing is painted there, or when a picture or a blend is. */
  ground?: string;
  /** What reaches into the box and is left out. */
  dropped: { text: number; background: number; pictures: number };
  /** Pictures kept because they sit wholly inside the box. A caller notes them. */
  pictures: number;
}

/** A node's colour when it is one flat, opaque paint; otherwise undefined. */
function flatFill(n: PdfNode): string | undefined {
  if (n._gradient || n._softMask) return undefined;
  if (finite(n.opacity) && n.opacity < 100) return undefined;
  if (n._vectorPath) return n._vectorStroke && !n._vectorFill ? undefined : hex6(n._vectorFill);
  return n.kind === 'box' ? hex6(n.fill) : undefined;
}

function hex6(c: unknown): string | undefined {
  const s = String(c ?? '').trim().toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  return /^#[0-9a-f]{6}ff$/.test(s) ? s.slice(0, 7) : undefined;
}

/**
 * Choose what a lifted mark draws (plan 380): the cluster's members, any other
 * shape wholly inside `box`, and text whose anchor is inside `box`. Nothing else.
 * `box` is the window the mark is cut to, in the page's point space.
 *
 * A picture kept this way is counted in `pictures`. The colour under the mark is
 * the last flat, opaque shape painted before its first member that covers its
 * whole rectangle; a picture or a blend there leaves it unknown. Member opacity is
 * kept because members are drawn as they are. Pure, bounded by
 * PDF_ARTWORK_MAX_NODES, never throws on a malformed node.
 */
export function cleanMarkNodes(nodes: PdfNode[], art: Pick<VectorArtwork, 'indices' | 'rect'>, box: ArtworkRect): CleanMark {
  const out: CleanMark = { draw: [], dropped: { text: 0, background: 0, pictures: 0 }, pictures: 0 };
  if (!Array.isArray(nodes) || !Array.isArray(art?.indices) || !art.indices.length) return out;
  const members = new Set(art.indices);
  const first = art.indices.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY);
  let ground: string | undefined;
  for (let i = 0; i < nodes.length && i < PDF_ARTWORK_MAX_NODES; i++) {
    const n = nodes[i];
    if (!n || typeof n !== 'object') continue;
    if (members.has(i)) { out.draw.push(i); continue; }
    if (n.kind === 'text') {
      const run = textRun(n);
      if (!run) continue;
      // A run clipped away from the box paints nothing there, wherever it starts.
      const ink = pdfNodeExtent(n);
      if (contains(box, run.anchorX, run.anchorY) && (!ink || overlaps(box, ink))) out.draw.push(i);
      else if (overlaps(box, run.box)) out.dropped.text++;
      continue;
    }
    const e = pdfNodeExtent(n);
    if (e && !(e.w > 0 && e.h > 0)) continue;   // draws nothing
    const picture = n.kind === 'image' && !n._vectorPath;
    if (e && within(box, e)) {
      out.draw.push(i);
      if (picture) out.pictures++;
      continue;
    }
    if (e && !overlaps(box, e)) continue;
    if (picture) out.dropped.pictures++;
    else out.dropped.background++;
    if (i < first && e && within(e, art.rect)) ground = picture ? undefined : flatFill(n);
  }
  if (ground) out.ground = ground;
  return out;
}
