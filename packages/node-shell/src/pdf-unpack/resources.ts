// SPDX-License-Identifier: MPL-2.0
import type { PDFDocument, PDFContext, PDFObject } from 'pdf-lib';
import type { PdfNode, PdfSoftMaskDef } from '../../../../engine/src/pdf-map.ts';
import { interpretPdfDocPage, makePdfWalk, type PdfImageDesc as ImageDesc, type PdfWalk } from '../pdf-read.ts';
import type { TileSource } from './pdf-shading.ts';
import { pdfFontMetrics } from './pdf-font-metrics.ts';
import {
  backdropLuminosity, buildPattern, buildShading, decodedText, getKey,
  groupColorSpace, nameOf, numArray, softMaskId,
  type Ref, type ShadingCtx, type SoftMaskIdRegistry,
} from './pdf-objects.ts';

export interface InterpretedPage {
  nodes: PdfNode[];
  width: number;
  height: number;
  /** Raster XObjects found on this page, keyed by the id the engine echoes back. */
  imageStreams: Map<string, ImageDesc>;
  /** Function-based (ShadingType 1) shadings that need a raster tile, keyed by the
   *  opaque `tileKey` the engine echoes back on each gradient. Nothing is
   *  rasterised until a caller asks - a page that never paints one pays nothing. */
  tiles: Map<string, TileSource>;
}

/**
 * Decode + interpret ONE page (0-based) into DesignNodes with unresolved placeholders.
 *
 * `diag` is the DIAGNOSTIC sink - dotted codes from the resource decoders and the
 * engine interpreter, one per approximated or dropped paint. It is not the
 * caller's user-facing warn stream: a single app screenshot legitimately emits
 * ~80 `pattern.tiling.collapsed` lines, which is a report, not a notification. The
 * docs-shot audit reads each code verbatim; parsePdfFile summarises the report.
 *
 * The walk uses `interpretPdfDocPage` with the shared soft-mask, shading and
 * pattern decoders. The caller encodes any shading tiles.
 */
export function interpretPage(doc: PDFDocument, pageIndex: number, diag: (msg: string) => void = () => {}): InterpretedPage {
  const tiles = new Map<string, TileSource>();
  const page = interpretPdfDocPage(doc, pageIndex, {
    diag,
    walk: (ctx, imageStreams, warn) => makeExtractCtx(ctx, imageStreams, tiles, warn),
  });
  return { nodes: page.nodes as PdfNode[], width: page.width, height: page.height, imageStreams: page.imageStreams, tiles };
}

/**
 * The walk for one page: node-shell's resource walk (fonts, XObjects, ExtGState
 * alpha, optional content) with the three shared decoders plugged in. The
 * shading and pattern decoders get a `ShadingCtx` whose `resources` recurses
 * through the same walk, so a tiling pattern's own fonts and images register in
 * the page's `imageStreams` exactly as before. `maskIds` is the soft-mask
 * identity registry: /G object → ordinal, and mask variant → engine-facing id.
 */
export function makeExtractCtx(ctx: PDFContext, imageStreams: Map<string, ImageDesc>, tiles: Map<string, TileSource>, warn: (m: string) => void): PdfWalk {
  const maskIds: SoftMaskIdRegistry = { groups: new Map(), ids: new Map() };
  const sc: ShadingCtx = { ctx, tiles, warn, resources: (d: Ref, depth: number) => walk.resources(d, depth) };
  const walk = makePdfWalk(ctx, imageStreams, warn, {
    softMask: (ec, sm, depth) => buildSoftMask(ec, maskIds, sm, depth),
    shading: (_ec, ref) => buildShading(sc, ref),
    pattern: (_ec, ref, depth) => buildPattern(sc, ref, depth),
    fontMetrics: pdfFontMetrics,
  });
  return walk;
}

/**
 * Pre-decode an ExtGState /SMask into a `PdfSoftMaskDef` - PDF 32000-1 section 11.6.5.2.
 *
 * The whole point of this function is the shell/engine split: the mask group /G is a
 * form XObject, so all the shell has to do is decode its stream, pull its /Matrix and
 * /BBox, and extract its resources through the SAME recursive walker every other form
 * uses. That registers the mask's own image XObjects in `ec.imageStreams`, so a
 * blurred-shadow JPEG resolves through the existing DCTDecode pass-through (no decode,
 * no re-encode) with zero new byte code. The engine then runs the content stream with
 * its ordinary interpreter and emits an SVG `<mask>` - it never learns that a mask is
 * usually a raster.
 *
 * Returns `true` (never `false`) on any decode failure: `false` means "no mask", which
 * would make the interpreter paint the unmasked shadow ink as a hard grey plate.
 */
export function buildSoftMask(ec: PdfWalk, maskIds: SoftMaskIdRegistry, smRef: Ref, depth: number): PdfSoftMaskDef | true {
  const ctx = ec.ctx;
  // A mask group's resources can name further masks. The resource walk's own depth cap
  // terminates that, but a full resource walk per level is expensive for something
  // the engine refuses past one level of nesting anyway - so stop early and cheaply.
  if (depth > 4) return true;
  try {
    const gRef = getKey(ctx, smRef, 'G');
    const g = ctx.lookup(gRef as PDFObject | undefined);
    if (!g) return true;
    const content = decodedText(ctx, gRef);
    if (content == null) return true;

    // Table 144's five keys are /Type, /S, /G, /BC and /TR - all five are read here or
    // are inert (/Type). The two that can silently change the mask's meaning are
    // resolved BEFORE the id is minted, because they are part of its identity.
    const subtype: 'Luminosity' | 'Alpha' = nameOf(ctx, getKey(ctx, smRef, 'S')) === 'Alpha' ? 'Alpha' : 'Luminosity';
    // /TR: a transfer function over the mask values. /Identity is the no-op; anything
    // else (incl. a function stream, where nameOf yields null) is unrepresentable in
    // an SVG <mask>, so the engine refuses the group rather than use a wrong curve.
    const tr = getKey(ctx, smRef, 'TR');
    const transfer = !!tr && nameOf(ctx, tr) !== 'Identity';
    // /BC: the backdrop colour the group is composited against, expressed in the
    // GROUP's colour space (section 11.6.5.2) and in force everywhere outside the /BBox.
    // Only a BLACK backdrop (luminosity 0, which is also the default when /BC is
    // absent) is expressible: any brighter backdrop reveals content out to infinity
    // and a userSpaceOnUse <mask> region cannot say that, so the engine refuses.
    //
    // The colour space is not optional context - it decides the sign. `[0 0 0 0]` is
    // BLACK in DeviceRGB but WHITE in DeviceCMYK, and reading the latter as black is
    // the unsafe failure: it hides live artwork outside a bbox instead of revealing
    // that content. Print PDFs can contain CMYK group spaces.
    // Unconvertible space (absent /CS, /Separation, /DeviceN, /Indexed…) → report a
    // white backdrop, i.e. refuse: dropping the mask can only leave content visible.
    //
    // Per Table 144 /BC "shall be consulted only if the subtype S is Luminosity"; an
    // /Alpha mask ignores the backdrop entirely.
    let backdrop: number | undefined;
    if (subtype === 'Luminosity') {
      const bc = numArray(ctx, getKey(ctx, smRef, 'BC'));
      if (bc && bc.length) {
        const lum = backdropLuminosity(groupColorSpace(ctx, gRef), bc);
        if (lum == null) ec.warn('smask.bc.unconvertible');
        backdrop = lum ?? 1;
      }
    }

    // One id per DISTINCT mask, where "distinct" means the /G group AND every /SMask
    // key that changes how it is interpreted - keying on /G alone let two dicts sharing
    // one blur group collide.
    const def: PdfSoftMaskDef = {
      id: softMaskId(maskIds, g as object, subtype, transfer, backdrop),
      subtype,
      content,
      resources: ec.resources(getKey(ctx, gRef, 'Resources'), depth + 1),
    };
    const bbox = numArray(ctx, getKey(ctx, gRef, 'BBox'));
    if (bbox && bbox.length >= 4) def.bbox = bbox;
    const matrix = numArray(ctx, getKey(ctx, gRef, 'Matrix'));
    if (matrix && matrix.length >= 6) def.matrix = matrix;
    if (transfer) def.transfer = true;
    if (backdrop !== undefined) def.backdrop = backdrop;
    // DELIBERATE, recorded: the group's /Group /K (knockout) is not read. Knockout only
    // changes the result where objects INSIDE the mask group overlap with transparency,
    // and the interpreter's painter model already approximates that everywhere else;
    // refusing every knockout group would cost more fidelity than it buys. /Group /I
    // (isolated) needs no handling - section 11.6.5.2 composites a luminosity group against
    // /BC alone, which is isolated behaviour by definition.
    return def;
  } catch { return true; }
}

