// SPDX-License-Identifier: MPL-2.0
/**
 * Display type checks over a mounted Design canvas (plan 399, M1).
 *
 * The engine's display-type.ts owns the measuring: ink edges, pair gaps and how a
 * title survives a thumbnail. This module gathers what those need from the painted
 * page: where the browser put each line of large text, the glyph outlines of that
 * line and the pixels of the canvas. Outlines and pixels are injected, as the font
 * resolver is for the mounted audit, so the checks run with neither and skip what
 * they cannot measure.
 *
 * Cost is bounded: `MAX_TYPE_LAYERS` layers, `MAX_LINES_PER_LAYER` lines each and the
 * engine's own glyph cap per line. A failed lookup skips that layer. Nothing here
 * changes the document, and every finding is advice.
 */
import {
  DISPLAY_MIN_FONT_SIZE,
  PAIR_GAP_MAX_GLYPHS,
  PAIR_GAP_MIN_GLYPHS,
  edgeIsRound,
  gapFindings,
  inkAlignmentFindings,
  inkEdges,
  pairGaps,
  smallSizeLegibility,
  strokeThickness,
} from '@lolly/engine';
import type { GlyphOutline, InkAlignmentLayer, PairGapFinding, RgbaImage, SharedEdge } from '@lolly/engine';

/** The most text layers read for outlines, largest type first. */
export const MAX_TYPE_LAYERS = 12;
/** The most rendered lines of one layer that are outlined. */
export const MAX_LINES_PER_LAYER = 8;
/** Stroke thickness per font size per unit of CSS weight, used when no outline is at hand. */
export const STROKE_PER_WEIGHT = 0.0002;
/** A glyph whose ink ends further below the baseline than this share of the font size descends. */
const DESCENDER_RATIO = 0.04;

export type DisplayTypeFindingId = 'design.type.ink-misaligned' | 'design.type.pair-gap' | 'design.type.small-size';

export interface DisplayTypeEvidence {
  name: string;
  other?: string;
  edge?: SharedEdge;
  px?: string;
  pair?: string;
  spacing?: 'tight' | 'loose';
  ratio?: string;
  stroke?: string;
}

export interface DisplayTypeFinding {
  id: DisplayTypeFindingId;
  severity: 'warn' | 'info';
  layerId: string;
  /** The layer field the finding is about, for the audit's path. */
  field: 'text' | 'font';
  evidence: DisplayTypeEvidence;
  message: string;
}

export interface DisplayTypeChecked {
  inkAlignment: number;
  pairGaps: number;
  smallSize: number;
}

/** A box in client px, as `getBoundingClientRect` gives one. */
export interface ClientBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** One rendered line of one text node. */
export interface MountedTextLine {
  text: string;
  /** Where the browser drew the line, in client px. */
  rect: ClientBox;
  /** The line's baseline below `rect.top`, in CSS px of the document. */
  baseline: number;
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  /** CSS px. */
  fontSize: number;
  letterSpacing: string;
  fontFeatureSettings: string;
  /** The element that holds the text, for its `lang`. */
  at: Element;
}

export interface MountedLineOutline {
  /** The whole line's outline: x from the line's left edge, baseline at y = 0, in CSS px. */
  d: string;
  /** The same outline one drawn piece at a time, left to right. */
  glyphs: GlyphOutline[];
}

/** The outline an export would draw for a rendered line, or null when it has none. */
export type MountedOutlineResolver = (line: MountedTextLine) => Promise<MountedLineOutline | null>;

export interface MountedPixels {
  image: RgbaImage;
  /** The client box of the part of the page the picture shows. */
  rect: ClientBox;
}

/** A picture of the painted canvas, or null when none can be taken. */
export type MountedPixelReader = (canvas: HTMLElement) => Promise<MountedPixels | null>;

export interface DisplayTypeLayer {
  id: string;
  name: string;
  box: HTMLElement;
  text: HTMLElement;
  rotated: boolean;
}

export interface DisplayTypeOptions {
  outlineText?: MountedOutlineResolver;
  readPixels?: MountedPixelReader;
  styleOf: (element: Element) => CSSStyleDeclaration;
  /** Yields to the page between layers and throws when the audit is obsolete. */
  checkpoint: () => Promise<void>;
  /** Test seam; the default reads the browser's own line boxes. */
  linesOf?: (text: HTMLElement, styleOf: (element: Element) => CSSStyleDeclaration) => MountedTextLine[];
}

const isAbort = (error: unknown): boolean => error instanceof Error && error.name === 'AbortError';

let measure: CanvasRenderingContext2D | null | undefined;

/** The font's ascent and descent in CSS px, from the browser's own font metrics. */
function fontMetrics(style: CSSStyleDeclaration, fontSize: number): { ascent: number; descent: number } {
  if (measure === undefined) {
    try {
      measure = document.createElement('canvas').getContext('2d');
    } catch {
      measure = null;
    }
  }
  if (!measure) return { ascent: fontSize * 0.8, descent: fontSize * 0.2 };
  measure.font = `${style.fontStyle || 'normal'} ${style.fontWeight || 400} ${fontSize}px ${style.fontFamily || 'sans-serif'}`;
  const metrics = measure.measureText('Mg');
  return {
    ascent: metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent ?? fontSize * 0.8,
    descent: metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent ?? fontSize * 0.2,
  };
}

function transformed(text: string, transform: string): string {
  if (transform === 'uppercase') return text.toUpperCase();
  if (transform === 'lowercase') return text.toLowerCase();
  return text;
}

/**
 * The rendered lines of a text element, one entry per line of each text node, with
 * edge whitespace dropped so a line's box starts at its first drawn letter. A soft
 * wrap inserts no character, so a new line is read from the jump in a character's top.
 */
export function renderedTextLines(
  root: HTMLElement,
  styleOf: (element: Element) => CSSStyleDeclaration
): MountedTextLine[] {
  const lines: MountedTextLine[] = [];
  const scale = clientScale(root);
  const walker = root.ownerDocument.createTreeWalker(root, 4);
  const probe = root.ownerDocument.createRange();
  if (typeof probe.getClientRects !== 'function') return lines;
  for (let node = walker.nextNode(); node && lines.length < MAX_LINES_PER_LAYER; node = walker.nextNode()) {
    const full = node.nodeValue ?? '';
    const parent = node.parentElement;
    if (!full.trim() || !parent || parent.closest('script,style,svg,[data-export-hide],.lolly-emoji-text')) continue;
    const style = styleOf(parent);
    const fontSize = Number.parseFloat(style.fontSize) || 0;
    if (fontSize <= 0) continue;
    const breaks = [0];
    let previousTop: number | null = null;
    for (let index = 0; index < full.length; index++) {
      if (full[index] === '\n') {
        breaks.push(index + 1);
        previousTop = null;
        continue;
      }
      probe.setStart(node, index);
      probe.setEnd(node, index + 1);
      const rects = probe.getClientRects();
      if (!rects.length) continue;
      const top = rects[rects.length - 1]!.top;
      if (previousTop !== null && Math.abs(top - previousTop) > 0.5) breaks.push(index);
      previousTop = top;
    }
    breaks.push(full.length);
    const { ascent, descent } = fontMetrics(style, fontSize);
    for (let k = 0; k + 1 < breaks.length && lines.length < MAX_LINES_PER_LAYER; k++) {
      const slice = full.slice(breaks[k]!, breaks[k + 1]!);
      const start = breaks[k]! + slice.length - slice.trimStart().length;
      const end = breaks[k + 1]! - (slice.length - slice.trimEnd().length);
      if (end <= start) continue;
      probe.setStart(node, start);
      probe.setEnd(node, end);
      const rect = probe.getBoundingClientRect();
      if (!(rect.width > 0.5) || !(rect.height > 0.5)) continue;
      const height = rect.height / scale;
      lines.push({
        text: transformed(full.slice(start, end), style.textTransform),
        rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
        baseline: (height - (ascent + descent)) / 2 + ascent,
        fontFamily: style.fontFamily,
        fontWeight: style.fontWeight,
        fontStyle: style.fontStyle,
        fontSize,
        letterSpacing: style.letterSpacing,
        fontFeatureSettings: style.fontFeatureSettings,
        at: parent,
      });
    }
  }
  return lines;
}

/** Client px per CSS px of the document at `element`: the stage zoom, 1 when unscaled. */
function clientScale(element: HTMLElement): number {
  const width = element.offsetWidth;
  const drawn = element.getBoundingClientRect().width;
  return width > 0 && drawn > 0 ? drawn / width : 1;
}

const RIGHT_TO_LEFT = /[֐-ࣿיִ-﷿ﹰ-﻿]/;

interface OutlinedLine {
  line: MountedTextLine;
  outline: MountedLineOutline;
}

interface MeasuredLayer {
  layer: DisplayTypeLayer;
  fontSize: number;
  fontWeight: number;
  lines: MountedTextLine[];
  outlined: OutlinedLine[];
}

/** The ink of one layer in canvas px, for the edges its alignment lets two layers share. */
function inkLayer(measured: MeasuredLayer, canvasBox: ClientBox, scale: number, styleOf: DisplayTypeOptions['styleOf']): InkAlignmentLayer | null {
  const { layer, outlined } = measured;
  if (!outlined.length) return null;
  if (outlined.some((entry) => RIGHT_TO_LEFT.test(entry.line.text))) return null;
  const style = styleOf(layer.text);
  if (style.direction === 'rtl') return null;
  const boxRect = layer.box.getBoundingClientRect();
  const x = (client: number): number => (client - canvasBox.left) / scale;
  const y = (client: number): number => (client - canvasBox.top) / scale;
  const box: InkAlignmentLayer['box'] = {};
  const ink: InkAlignmentLayer['ink'] = {};
  const round: NonNullable<InkAlignmentLayer['round']> = {};
  const align = style.textAlign;
  const leftAligned = align === 'left' || align === 'start' || align === 'justify' || !align;
  const rightAligned = align === 'right' || align === 'end';
  const firstTop = Math.min(...outlined.map((entry) => entry.line.rect.top));
  for (const { line, outline } of outlined) {
    const drawn = outline.glyphs.filter((glyph) => inkEdges(glyph.d));
    if (!drawn.length) continue;
    const originX = x(line.rect.left);
    const originY = y(line.rect.top) + line.baseline;
    const first = drawn[0]!;
    const last = drawn[drawn.length - 1]!;
    if (leftAligned) {
      const left = originX + inkEdges(first.d)!.left;
      if (ink.left === undefined || left < ink.left) {
        ink.left = left;
        round.left = edgeIsRound(first.d, 'left');
      }
    }
    if (rightAligned) {
      const right = originX + inkEdges(last.d)!.right;
      if (ink.right === undefined || right > ink.right) {
        ink.right = right;
        round.right = edgeIsRound(last.d, 'right');
      }
    }
    if (Math.abs(line.rect.top - firstTop) > 0.5 * scale) continue;
    box.baseline = originY;
    for (const glyph of drawn) {
      const edges = inkEdges(glyph.d)!;
      const top = originY + edges.top;
      if (ink.top === undefined || top < ink.top) {
        ink.top = top;
        round.top = edgeIsRound(glyph.d, 'top');
      }
      if (edges.bottom > line.fontSize * DESCENDER_RATIO) continue;
      const bottom = originY + edges.bottom;
      if (ink.baseline === undefined || bottom > ink.baseline) {
        ink.baseline = bottom;
        round.baseline = edgeIsRound(glyph.d, 'bottom');
      }
    }
  }
  if (leftAligned) box.left = x(boxRect.left);
  if (rightAligned) box.right = x(boxRect.left + boxRect.width);
  box.top = y(boxRect.top);
  return { id: layer.id, name: layer.name, fontSize: measured.fontSize, box, ink, round };
}

/** The tightest and the loosest pair of one layer: at most two rows however long the text. */
function worstPairs(found: readonly PairGapFinding[]): PairGapFinding[] {
  let tight: PairGapFinding | null = null;
  let loose: PairGapFinding | null = null;
  for (const finding of found) {
    const share = finding.gap / finding.median;
    if (finding.spacing === 'tight' && (!tight || share < tight.gap / tight.median)) tight = finding;
    if (finding.spacing === 'loose' && (!loose || share > loose.gap / loose.median)) loose = finding;
  }
  return [tight, loose].filter((finding): finding is PairGapFinding => finding !== null);
}

function unionBox(boxes: readonly ClientBox[]): ClientBox | null {
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.left + box.width));
  const bottom = Math.max(...boxes.map((box) => box.top + box.height));
  return { left, top, width: right - left, height: bottom - top };
}

/** Read the display type of a settled canvas. Never throws, except to stop an obsolete audit. */
export async function auditDisplayType(
  canvas: HTMLElement,
  layers: readonly DisplayTypeLayer[],
  options: DisplayTypeOptions
): Promise<{ findings: DisplayTypeFinding[]; checked: DisplayTypeChecked }> {
  const findings: DisplayTypeFinding[] = [];
  const checked: DisplayTypeChecked = { inkAlignment: 0, pairGaps: 0, smallSize: 0 };
  if (!options.outlineText && !options.readPixels) return { findings, checked };
  const { styleOf } = options;
  const linesOf = options.linesOf ?? renderedTextLines;

  const sized: MeasuredLayer[] = [];
  for (const layer of layers) {
    try {
      const style = styleOf(layer.text);
      const fontSize = Number.parseFloat(style.fontSize) || 0;
      if (fontSize <= 0) continue;
      sized.push({ layer, fontSize, fontWeight: Number.parseInt(style.fontWeight, 10) || 400, lines: [], outlined: [] });
    } catch {
      /* a layer whose style cannot be read is left out */
    }
  }
  sized.sort((a, b) => b.fontSize - a.fontSize);
  const read = sized.slice(0, MAX_TYPE_LAYERS);

  for (const measured of read) {
    await options.checkpoint();
    try {
      measured.lines = linesOf(measured.layer.text, styleOf).slice(0, MAX_LINES_PER_LAYER);
    } catch {
      measured.lines = [];
    }
    if (!options.outlineText || measured.layer.rotated) continue;
    for (const line of measured.lines) {
      if (line.fontSize < DISPLAY_MIN_FONT_SIZE) continue;
      try {
        const outline = await options.outlineText(line);
        if (outline) measured.outlined.push({ line, outline: { d: outline.d, glyphs: outline.glyphs.slice(0, PAIR_GAP_MAX_GLYPHS) } });
      } catch (error) {
        if (isAbort(error)) throw error;
      }
    }
  }

  if (options.outlineText) {
    const canvasBox = canvas.getBoundingClientRect();
    const scale = clientScale(canvas);
    const inked: InkAlignmentLayer[] = [];
    for (const measured of read) {
      await options.checkpoint();
      try {
        const layer = inkLayer(measured, canvasBox, scale, styleOf);
        if (layer) inked.push(layer);
        const found: PairGapFinding[] = [];
        for (const { outline } of measured.outlined) {
          if (outline.glyphs.length < PAIR_GAP_MIN_GLYPHS) continue;
          checked.pairGaps++;
          found.push(...gapFindings(pairGaps(outline.glyphs)));
        }
        for (const pair of worstPairs(found)) {
          const name = measured.layer.name;
          findings.push({
            id: 'design.type.pair-gap',
            severity: 'info',
            layerId: measured.layer.id,
            field: 'text',
            evidence: { name, pair: pair.pair, spacing: pair.spacing },
            message:
              pair.spacing === 'tight'
                ? `In “${name}”, “${pair.pair}” sits closer together than the rest of the line.`
                : `In “${name}”, “${pair.pair}” sits further apart than the rest of the line.`,
          });
        }
      } catch (error) {
        if (isAbort(error)) throw error;
      }
    }
    checked.inkAlignment = inked.length;
    try {
      for (const finding of inkAlignmentFindings(inked)) {
        const px = finding.difference.toFixed(1);
        findings.push({
          id: 'design.type.ink-misaligned',
          severity: 'info',
          layerId: finding.a.id,
          field: 'text',
          evidence: { name: finding.a.name, other: finding.b.name, edge: finding.edge, px },
          message: `“${finding.a.name}” and “${finding.b.name}” share a box edge but their letters do not line up (${px} px).`,
        });
      }
    } catch {
      /* advice only: a failed comparison reports nothing */
    }
  }

  if (options.readPixels && read.length) {
    await options.checkpoint();
    try {
      const pixels = await options.readPixels(canvas);
      const shown = pixels && pixels.rect.width > 0 && pixels.rect.height > 0 ? pixels : null;
      // The title is the largest type the picture shows.
      const title = shown
        ? read.find((measured) => {
            if (measured.layer.rotated) return false;
            const rect = measured.layer.text.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            return cx >= shown.rect.left && cx <= shown.rect.left + shown.rect.width && cy >= shown.rect.top && cy <= shown.rect.top + shown.rect.height;
          })
        : undefined;
      if (shown && title) {
        const perClient = shown.image.width / shown.rect.width;
        const area = unionBox(title.lines.map((line) => line.rect)) ?? title.layer.text.getBoundingClientRect();
        const outline = title.outlined[0]?.outline.d;
        const stroke = (outline ? strokeThickness(outline) : null) ?? title.fontSize * title.fontWeight * STROKE_PER_WEIGHT;
        const result = smallSizeLegibility(
          shown.image,
          { x: (area.left - shown.rect.left) * perClient, y: (area.top - shown.rect.top) * perClient, width: area.width * perClient, height: area.height * perClient },
          { stroke: stroke * clientScale(canvas) * perClient }
        );
        if (result) {
          checked.smallSize = 1;
          if (!result.legible) {
            const name = title.layer.name;
            findings.push({
              id: 'design.type.small-size',
              severity: 'info',
              layerId: title.layer.id,
              field: 'font',
              evidence: { name, ratio: result.ratio.toFixed(1), ...(result.stroke !== null ? { stroke: result.stroke.toFixed(1) } : {}) },
              message: `“${name}” is hard to read at thumbnail size.`,
            });
          }
        }
      }
    } catch (error) {
      if (isAbort(error)) throw error;
    }
  }

  return { findings, checked };
}
