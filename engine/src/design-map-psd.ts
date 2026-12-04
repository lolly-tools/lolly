// SPDX-License-Identifier: MPL-2.0
/**
 * Pure Photoshop / layered-raster to Design mapper (plan 380 M8).
 *
 * Turns a decoded `LayeredRasterDoc` into Design boxes: live text boxes with
 * inline run markup, editable rectangles/ellipses/rounded shapes, authored
 * cubic paths, solid fills, clipping links, and picture boxes referencing
 * caller-supplied image refs or placeholder keys. Runs identically in the
 * browser, the CLI, and MCP with zero DOM or Node built-ins.
 */

import { finalizeBoxes, type DesignMapOptions } from './design-map.ts';
import { encodeAuthoredPaths } from './geom/authored-url.ts';
import type { PageText, TextBlock } from './pdf-text.ts';
import type { PsdStroke, PsdSubpath, PsdTextRun } from './psd-layer-semantics.ts';
import { sameWinding, unionOutline } from './psd-outline.ts';
import type { LayeredRasterDoc, RasterLayer } from './raster-layers.ts';

const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const UL_RE = /^(\s*)•\s+/;
const OL_RE = /^(\s*)(\d{1,3})\.\s+/;

/** Compact-URL-safe label: strip wire delimiters `,` and `~`. */
const scrub = (s: string): string => s.replace(/[,~]/g, ' ').trim();

/** Group path string for a layer ('Outer/Inner'), from the doc's group rows. */
export function psdGroupPathOf(l: RasterLayer, doc: LayeredRasterDoc): string {
  return l.groupPath
    .map((i) => scrub(doc.layers[i]?.name ?? ''))
    .filter(Boolean)
    .join('/');
}

/**
 * One layer as a Design image node, placed at its natural bounds. Layer opacity
 * is a 0..1 fraction while a DesignNode opacity is a 0..100 percentage.
 */
export function designNodeFromLayer(l: RasterLayer, image: unknown, group: string): Record<string, unknown> {
  return {
    kind: 'image',
    x: l.x,
    y: l.y,
    w: l.width,
    h: l.height,
    rot: 0,
    opacity: Math.round(l.opacity * 100),
    image,
    fit: 'fill',
    blend: l.blend === 'normal' ? undefined : l.blend,
    group: group || undefined,
  };
}

interface InlineChar {
  ch: string;
  i: boolean;
  c: string | null;
  w: number | null;
  u: boolean;
  s: boolean;
}

function lineToInlineMarkup(line: InlineChar[]): string {
  let src = '';
  const text = line.map((c) => c.ch).join('');
  let start = 0;
  const mb = text.match(UL_RE);
  if (mb) { src += `${mb[1]!}- `; start = mb[0].length; }
  else {
    const mo = text.match(OL_RE);
    if (mo) { src += `${mo[1]!}${mo[2]!}. `; start = mo[0].length; }
  }
  let run = '';
  let cur: Omit<InlineChar, 'ch'> | null = null;
  const flush = (): void => {
    if (!cur || run === '') { run = ''; return; }
    const mm = run.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
    const lead = mm[1]!, core = mm[2]!, tail = mm[3]!;
    const esc = core.replace(/([*_])/g, '\\$1');
    src += lead;
    if (!core) { run = ''; return; }
    let inner = cur.i ? `*${esc}*` : esc;
    const attrs: string[] = [];
    if (cur.c && HEX_RE.test(cur.c)) attrs.push(cur.c);
    if (cur.w != null) attrs.push(`w${cur.w}`);
    if (cur.u) attrs.push('u');
    if (cur.s) attrs.push('s');
    if (attrs.length) inner = `{${attrs.join(' ')}|${inner}}`;
    src += inner + tail;
    run = '';
  };
  for (let k = start; k < line.length; k++) {
    const c = line[k]!;
    if (!cur || c.i !== cur.i || c.c !== cur.c || c.w !== cur.w || c.u !== cur.u || c.s !== cur.s) {
      flush();
      cur = { i: c.i, c: c.c, w: c.w, u: c.u, s: c.s };
    }
    run += c.ch;
  }
  flush();
  return src;
}

/**
 * Photoshop style runs as Design's inline markup: italic, plus colour, weight,
 * underline and strikethrough where a run differs from the box defaults.
 */
export function psdRunsToMarkup(
  runs: ReadonlyArray<Pick<PsdTextRun, 'text' | 'weight' | 'italic' | 'color' | 'underline' | 'strike'>>,
  base: { weight: number; color: string | null },
): string {
  const baseColor = (base.color ?? '').toLowerCase();
  const lines: InlineChar[][] = [[]];
  for (const run of runs) {
    const color = run.color && run.color.toLowerCase() !== baseColor ? run.color.toLowerCase() : null;
    const weight = run.weight !== base.weight ? Math.min(900, Math.max(100, Math.round(run.weight / 100) * 100)) : null;
    for (const ch of run.text) {
      if (ch === '\n') { lines.push([]); continue; }
      lines[lines.length - 1]!.push({ ch, i: run.italic, c: color, w: weight, u: run.underline, s: run.strike });
    }
  }
  return lines.map(lineToInlineMarkup).join('\n');
}

/**
 * A Photoshop stroke's cap, join and dashes as Design box fields.
 */
export function strokeFields(stroke: PsdStroke): Record<string, unknown> {
  return {
    strokeCap: stroke.cap,
    strokeJoin: stroke.join,
    ...(stroke.dash ? { strokeDash: stroke.dash[0] === 0 ? 'dotted' : 'dashed', strokeDashArray: stroke.dash.join(' ') } : {}),
  };
}

function strokedBox(
  box: { x: number; y: number; w: number; h: number },
  radius: number,
  stroke: PsdStroke | null,
): { x: number; y: number; w: number; h: number; radius: number } {
  const grow = !stroke ? 0 : stroke.align === 'outside' ? stroke.width : stroke.align === 'center' ? stroke.width / 2 : 0;
  const r = (v: number): number => Math.round(v * 100) / 100;
  return { x: r(box.x - grow), y: r(box.y - grow), w: r(box.w + 2 * grow), h: r(box.h + 2 * grow), radius: radius > 0 ? r(radius + grow) : radius };
}

/**
 * Photoshop path knots (document pixels with incoming/outgoing control points)
 * encoded as an authored Design cubic path relative to its bounding box.
 */
export function designPathFromSubpaths(
  subpaths: PsdSubpath[],
): { wire: string; box: { x: number; y: number; w: number; h: number } } | null {
  const pts: number[][] = [];
  for (const sp of subpaths) for (const k of sp.knots) pts.push([k.x, k.y], [k.inX, k.inY], [k.outX, k.outY]);
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]!);
  const ys = pts.map((p) => p[1]!);
  const x = Math.floor(Math.min(...xs));
  const y = Math.floor(Math.min(...ys));
  const w = Math.max(1, Math.ceil(Math.max(...xs)) - x);
  const h = Math.max(1, Math.ceil(Math.max(...ys)) - y);
  const fx = (v: number): number => (v - x) / w;
  const fy = (v: number): number => (v - y) / h;
  const authored = subpaths.map((sp) => ({
    kind: 'cubic' as const,
    closed: sp.closed,
    nodes: sp.knots.map((k) => ({
      x: fx(k.x),
      y: fy(k.y),
      hInX: fx(k.inX) - fx(k.x),
      hInY: fy(k.inY) - fy(k.y),
      hOutX: fx(k.outX) - fx(k.x),
      hOutY: fy(k.outY) - fy(k.y),
      continuity: 'corner' as const,
    })),
  }));
  try {
    return { wire: encodeAuthoredPaths(authored), box: { x, y, w, h } };
  } catch {
    return null;
  }
}

/** A layer that comes into Design as something editable, not as its pixels. */
export interface LiveDesignNode {
  kind: 'text' | 'shape' | 'path' | 'fill';
  /** A DesignNode for `finalizeBoxes`. */
  node: Record<string, unknown>;
  /** For a path: the Design `path` field (an authored cubic path, nodes as fractions of the box). */
  path?: string;
  /** For text: the text with its per-run styles as Design inline markup. */
  markup?: string;
  /** Box fields set after `finalizeBoxes` (stroke cap, join, dashes). */
  fields?: Record<string, unknown>;
  /** What this mapping cannot keep, beyond the layer's own notes. */
  notes: string[];
}

/**
 * The editable Design node for a Photoshop layer, or null when the layer comes
 * in as pixels. Reads the layer's `psd` semantics (engine/src/psd-layer-semantics.ts).
 */
export function liveDesignNode(l: RasterLayer, canvas: { w: number; h: number }, group: string): LiveDesignNode | null {
  const s = l.psd;
  if (!s) return null;
  const opacity = Math.round(l.opacity * (s.fillOpacity ?? 1) * 100);
  const common = { opacity, blend: l.blend === 'normal' ? undefined : l.blend, group: group || undefined };
  const notes: string[] = [];
  if (s.fillOpacity != null) notes.push('Fill opacity was combined with the layer opacity.');
  if (s.text) {
    const x = s.text;
    return {
      kind: 'text',
      notes,
      markup: psdRunsToMarkup(x.runs, { weight: x.weight, color: x.color }),
      node: {
        kind: 'text',
        ...common,
        x: x.box.x,
        y: x.box.y,
        w: x.box.w,
        h: x.box.h,
        rot: x.rotation,
        text: x.text,
        fg: x.color ?? '#000000',
        fontSize: x.size,
        fontFamily: x.family ?? '',
        fontWeight: x.weight,
        textAlign: x.align,
        lineHeight: x.lineHeight,
        tracking: x.tracking,
        pad: 0,
        fill: '',
      },
    };
  }
  if (s.shape) {
    const x = s.shape;
    const at = strokedBox(x.box, x.radius, x.stroke);
    return {
      kind: 'shape',
      notes,
      node: {
        kind: 'box',
        ...common,
        x: at.x,
        y: at.y,
        w: at.w,
        h: at.h,
        shape: x.kind === 'ellipse' ? 'ellipse' : x.kind === 'rounded' ? 'rounded' : 'rect',
        radius: at.radius,
        fill: x.fill ?? '',
        ...(x.stroke ? { stroke: x.stroke.color, strokeW: x.stroke.width } : {}),
      },
      ...(x.stroke ? { fields: strokeFields(x.stroke) } : {}),
    };
  }
  if (s.path) {
    let outline = sameWinding(s.path.subpaths);
    if (outline.length > 1 && s.path.stroke) {
      const merged = unionOutline(outline);
      if (merged) outline = merged;
      else notes.push('The stroke is drawn around each part of the shape, including where the parts overlap.');
    }
    const built = designPathFromSubpaths(outline);
    if (!built) return null;
    if (s.path.stroke && s.path.stroke.align !== 'center') {
      notes.push('The stroke is drawn centred on the outline; Photoshop drew it inside or outside.');
    }
    return {
      kind: 'path',
      notes,
      path: built.wire,
      node: {
        kind: 'box',
        ...common,
        ...built.box,
        fill: s.path.fill ?? '',
        ...(s.path.stroke ? { stroke: s.path.stroke.color, strokeW: s.path.stroke.width } : {}),
      },
      ...(s.path.stroke ? { fields: strokeFields(s.path.stroke) } : {}),
    };
  }
  if (s.fill) {
    const has = l.width > 0 && l.height > 0;
    return {
      kind: 'fill',
      notes,
      node: {
        kind: 'box',
        ...common,
        shape: 'rect',
        fill: s.fill,
        x: has ? l.x : 0,
        y: has ? l.y : 0,
        w: has ? l.width : canvas.w,
        h: has ? l.height : canvas.h,
      },
    };
  }
  return null;
}

export interface PsdDesignMapOptions {
  map?: DesignMapOptions;
  /** Resolve the `image` field for one raster layer (e.g. a `photo:<sha12>` placeholder key). */
  imageRef?: (layer: RasterLayer, index: number) => unknown;
}

export interface PsdMappedImage {
  /** Index into `boxes`. */
  boxIndex: number;
  /** Index into `doc.layers`. */
  layerIndex: number;
  name: string;
  width: number;
  height: number;
  ref: unknown;
}

export interface PsdDesignMapResult {
  width: number;
  height: number;
  background: string;
  boxes: Record<string, unknown>[];
  images: PsdMappedImage[];
  report: string[];
}

/**
 * Map a decoded PSD/PSB/XCF document to Design boxes. Live text, shapes, paths
 * and solid fills become editable boxes; raster layers become image boxes whose
 * `image` field comes from `opts.imageRef` (defaulting to a placeholder key).
 */
export function mapPsdToDesign(doc: LayeredRasterDoc, opts: PsdDesignMapOptions = {}): PsdDesignMapResult {
  type Planned = { layer: RasterLayer; layerIndex: number; live: LiveDesignNode | null };
  const planned: Planned[] = [];
  const report: string[] = [];

  for (let layerIndex = 0; layerIndex < doc.layers.length; layerIndex++) {
    const l = doc.layers[layerIndex]!;
    if (l.isGroup || !l.visible) continue;
    const live = liveDesignNode(l, { w: doc.width, h: doc.height }, psdGroupPathOf(l, doc));
    const name = l.name || 'Untitled layer';
    for (const note of [...(l.psd?.notes ?? []), ...(live?.notes ?? [])]) report.push(`${name}: ${note}`);
    if (live || l.pixels.length > 0) planned.push({ layer: l, layerIndex, live });
  }

  const clipTo: Array<number | null> = planned.map(() => null);
  for (let i = 0; i < planned.length; i++) {
    if (!planned[i]!.layer.clipped) continue;
    let base = i - 1;
    while (base >= 0 && planned[base]!.layer.clipped) base--;
    if (base < 0) continue;
    clipTo[i] = base;
    const b = planned[base]!.live;
    const exact = b?.kind === 'shape' && (b.node.shape === 'ellipse' || b.node.shape === 'rect');
    if (!exact) {
      const layerName = planned[i]!.layer.name || 'Untitled layer';
      const baseName = planned[base]!.layer.name || 'Untitled layer';
      report.push(`${layerName}: Clipped to the rectangle around "${baseName}", not its exact outline.`);
    }
  }

  const nodes: Record<string, unknown>[] = [];
  const paths: Array<string | null> = [];
  const fieldsFor = new Map<number, Record<string, unknown>>();
  const images: PsdMappedImage[] = [];

  for (let i = 0; i < planned.length; i++) {
    const { layer: l, layerIndex, live } = planned[i]!;
    if (live) {
      const node = { ...live.node };
      if (live.markup != null) node.text = live.markup;
      nodes.push(node);
      paths.push(live.path ?? null);
      if (live.fields) fieldsFor.set(i, live.fields);
      continue;
    }
    const ref = opts.imageRef ? opts.imageRef(l, i) : `photo:layer-${i + 1}`;
    nodes.push(designNodeFromLayer(l, ref, psdGroupPathOf(l, doc)));
    paths.push(null);
    images.push({
      boxIndex: i,
      layerIndex,
      name: scrub(l.name) || `Layer ${i + 1}`,
      width: l.width,
      height: l.height,
      ref,
    });
  }

  const boxes: Record<string, unknown>[] = finalizeBoxes(
    nodes as Parameters<typeof finalizeBoxes>[0],
    { prefix: 'psd', ...opts.map },
  ).map((b) => ({ ...b }));

  if (boxes.length === nodes.length) {
    boxes.forEach((b, i) => {
      const name = scrub(planned[i]!.layer.name).slice(0, 80);
      if (name) b.name = name;
      const wire = paths[i];
      if (wire) Object.assign(b, { kind: 'path', shape: 'rect', path: wire, fillRule: 'nonzero' });
      const fields = fieldsFor.get(i);
      if (fields) Object.assign(b, fields);
      const base = clipTo[i];
      if (base != null) b.clip = boxes[base]!.id;
    });
    for (const img of images) {
      if (typeof img.ref === 'string' && img.ref && boxes[img.boxIndex]) {
        boxes[img.boxIndex]!.image = img.ref;
      }
    }
  }

  return { width: doc.width, height: doc.height, background: '#ffffff', boxes, images, report };
}

/**
 * Extract readable text blocks from a PSD's visible type layers for Unpack
 * (plan 380 M8), ordered top-to-bottom then left-to-right.
 */
export function psdTextPage(doc: LayeredRasterDoc): PageText {
  const entries = doc.layers
    .filter((l) => !l.isGroup && l.visible && l.psd?.text && l.psd.text.text.trim().length > 0)
    .map((l) => l.psd!.text!)
    .sort((a, b) => (Math.abs(a.box.y - b.box.y) > 4 ? a.box.y - b.box.y : a.box.x - b.box.x));

  const blocks: TextBlock[] = entries.map((t) => ({
    kind: t.size >= 24 ? 'heading' : 'paragraph',
    ...(t.size >= 24 ? { level: t.size >= 36 ? 1 : 2 } : {}),
    text: t.text.trim(),
    size: t.size,
    bold: t.weight >= 600,
    column: 0,
  }));
  const text = blocks.map((b) => b.text).join('\n\n');
  const markdown = blocks
    .map((b) => (b.kind === 'heading' ? `${'#'.repeat(b.level ?? 2)} ${b.text}` : b.text))
    .join('\n\n');
  return { blocks, text, markdown, columns: 1, scanned: false, rotated: 0, order: 'geometric' };
}
