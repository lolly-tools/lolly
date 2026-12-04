// SPDX-License-Identifier: MPL-2.0
/** HTML inline text emission. Capabilities and filter IDs belong to one render;
 * DOM ranges and computed styles remain browser-shell concerns. */
import { parseTextShadow } from '@lolly/engine';
import { isTextUnder, recordTextEmission } from './export-text-report.ts';
import type { TextReportBuilder } from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { textStrokeAttrs, canVectoriseText, letterSpacingPx, featureSettingsToHb, textBaselineY, applyTextTransform } from './text-svg.ts';
import type { FontStyleSlice } from './text-svg.ts';
import type { VectorFont } from './font-registry.ts';
import { exportFontFamily } from './fallback-font-source.ts';
import { n2, parseCssColorFull } from './export-css.ts';
import { stylePaintsBox } from './export-pdf-leaf.ts';
import { firstStrongDirection, hasRtlText, type TextRunDirection } from '@lolly-tools/node-shell/text-bidi';
import { originNow, type Origin } from './export-origin.ts';
import { textClipHost, textClipPaint, type TextClipPaint } from './export-text-clip.ts';
import { isUnregisteredAskedFace, shouldUsePageFaceForNoFile } from './export-page-face.ts';

export interface InlineTextContext {
  readonly textReport?: TextReportBuilder;
  readonly text: Pick<NonNullable<HostV1['text']>, 'toPath'> | null;
  readonly log: HostV1['log'] | undefined;
  /** `at` is the run's element, whose `lang` the fallback fonts read (font-fill.ts). */
  readonly resolveFont: (style: FontStyleSlice, text: string, at?: Element | null) => Promise<VectorFont | null>;
  readonly fontMetrics: (style: CSSStyleDeclaration, size: number) => { ascent: number; descent: number };
  readonly nextShadowId: () => string;
  /** Read text from the flattened tree (page snapshots, ExportOpts.shadowSlots):
   *  see flatTextChildren. */
  readonly flatTree?: boolean;
}

/** Filter IDs are local to the output SVG, including interleaved/repeated renders. */
export function createInlineTextContext(capabilities: Omit<InlineTextContext, 'nextShadowId'>): InlineTextContext {
  let shadowUid = 0;
  return { ...capabilities, nextShadowId: () => `fctxsh-${++shadowUid}` };
}

// Underline / line-through carried by a computed style. text-decoration-line is NOT
// inherited, so a nested <strong>/<span> under a decorated ancestor computes 'none' - 
// the walkers therefore OR these flags down the tree rather than reading them only off
// the text node's immediate parent. (Neither vector walker reads text-decoration
// otherwise, so without this underline/strike render on screen but vanish in export.)
export interface Deco { u: boolean; s: boolean }
export function decoFlags(style: CSSStyleDeclaration): Deco {
  const td = String(style.textDecorationLine || style.textDecoration || '');
  return { u: /underline/.test(td), s: /line-through/.test(td) };
}
export function mergeDeco(a: Deco, b: Deco): Deco { return { u: a.u || b.u, s: a.s || b.s }; }

// Walks text nodes and inline elements, emitting one node per text line.
//
// By default each line becomes a true vector <path> (host.text.toPath, HarfBuzz
// shaped) so the SVG is self-contained and renders identically without the font
// installed - no bitmap, no <foreignObject>. Runs we can't vectorise faithfully
// (unresolved font, missing host.text or uncovered glyphs) fall back to a positioned <text>
// element. Line positions come from Range.getBoundingClientRect, same strategy as
// renderInlineContent for PDF.
export async function emitInlineTextSvg(
  ctx: InlineTextContext, NS: string, blockEl: ParentNode, blockStyle: CSSStyleDeclaration,
  rootRect: Origin, parentG: Element,
): Promise<void> {
  const textApi = ctx.text;
  // Filters need a <defs>. This function is called from both walkers and does not
  // own the document, so the sink is found from the tree it is writing into - the
  // root <svg>'s existing <defs>, or one created on demand.
  const ownerSvg = parentG.ownerDocument?.documentElement?.tagName === 'svg'
    ? parentG.ownerDocument.documentElement : parentG.closest?.('svg');
  const shadowDefs: Element = (ownerSvg?.querySelector?.('defs') as Element | null)
    ?? (() => {
      const d = document.createElementNS(NS, 'defs');
      (ownerSvg ?? parentG).insertBefore(d, (ownerSvg ?? parentG).firstChild);
      return d;
    })();

  async function walk(node: Node, nodeStyle: CSSStyleDeclaration, deco: Deco): Promise<void> {
    if (node.nodeType === 3) {
      const text = node.textContent;
      if (!text?.trim()) return;
      const col = parseCssColorFull(nodeStyle.color);
      const fillAttr  = col ? `rgb(${col[0]},${col[1]},${col[2]})` : null;
      const alphaAttr = col && col[3] < 1 ? String(col[3]) : null;
      // Text stroke: CSS -webkit-text-stroke on HTML text, or SVG stroke inside inline
      // SVG, plus paint-order/linejoin so an outer stroke exports as painted.
      const strokeAttrs = textStrokeAttrs(nodeStyle, parseCssColorFull);
      // A box that shows its gradient through its letters (export-text-clip.ts): the
      // run is filled with the box's gradient, worked out once from the first line read.
      const clipHost = textClipHost(node.parentElement, blockEl);
      // A decorative under-copy of the words is drawn, and counted as text by nobody.
      const under = isTextUnder(node.parentElement);
      const report = under ? undefined : ctx.textReport;
      let clipPaint: TextClipPaint | null | undefined;
      const gradientFill = (at: Origin): TextClipPaint | null => {
        if (!clipHost) return null;
        if (clipPaint === undefined) {
          clipPaint = textClipPaint(NS, clipHost, at, shadowDefs, ctx.nextShadowId);
          if (!clipPaint) ctx.log?.('warn', 'svg: text shows a background this export cannot draw through letters; the text colour is used');
        }
        return clipPaint;
      };
      const fontSizePx = parseFloat(nodeStyle.fontSize) || 16;
      // SUSE statics, a user's Google font (decompressed on demand) or the
      // platform face - whichever the family stack resolves to first.
      const vf = textApi ? await ctx.resolveFont(nodeStyle, text, node.parentElement) : null;
      const fontUrl = vf?.url ?? null;
      const vectorise = canVectoriseText(nodeStyle, fontUrl, Boolean(textApi));
      // Tracking + OpenType feature toggles are baked into the shaped path so the
      // outline matches the on-screen (and raster) run exactly.
      const letterSpacing = letterSpacingPx(nodeStyle.letterSpacing);
      const features = featureSettingsToHb(nodeStyle.fontFeatureSettings);

      // text-shadow, back-to-front (CSS paints the FIRST-listed shadow on top, so the
      // list is drawn in reverse). Each shadow is a DUPLICATE of the run's own
      // geometry - the outlined <path>, or the <text> fallback - recoloured, shifted
      // and blurred, rather than a filter on the original.
      //
      // Duplicates rather than a filter because a filter is all-or-nothing outside
      // SVG: svg-ir skips <filter> entirely, so an EMF/EPS/DXF export would lose the
      // shadow completely. A duplicated path survives those formats, and when the
      // blur is zero - the hard offset idiom - it is exact everywhere with no filter
      // at all.
      const textShadows = parseTextShadow(nodeStyle.textShadow).reverse();
      const appendWithShadows = (el: Element): void => {
        for (const sh of textShadows) {
          const col = parseCssColorFull(sh.color);
          if (!col) continue;
          const copy = el.cloneNode(true) as Element;
          copy.setAttribute('fill', `rgb(${col[0]},${col[1]},${col[2]})`);
          copy.setAttribute('fill-opacity', String(col[3]));
          // A stroke belongs to the text, not to its shadow: CSS shadows the rendered
          // glyph shape, and carrying the original's stroke colour through would draw
          // an outline in the wrong colour on top of the blur.
          copy.removeAttribute('stroke');
          copy.removeAttribute('stroke-width');
          copy.removeAttribute('stroke-opacity');
          // The offset goes on a wrapper so it composes with whatever transform the
          // original already carries (the outlined path is placed by translate()).
          const wrap = document.createElementNS(NS, 'g');
          wrap.setAttribute('transform', `translate(${n2(sh.x)},${n2(sh.y)})`);
          if (sh.blur > 0) {
            const fId = ctx.nextShadowId();
            const filt = document.createElementNS(NS, 'filter');
            filt.setAttribute('id', fId);
            filt.setAttribute('x', '-50%'); filt.setAttribute('y', '-50%');
            filt.setAttribute('width', '200%'); filt.setAttribute('height', '200%');
            // sRGB, because CSS composites shadows in sRGB and SVG's filter default
            // is linearRGB - the same blur looks materially lighter without this.
            filt.setAttribute('color-interpolation-filters', 'sRGB');
            const fe = document.createElementNS(NS, 'feGaussianBlur');
            fe.setAttribute('stdDeviation', String(n2(sh.blur / 2)));   // CSS blur radius → σ
            filt.appendChild(fe);
            shadowDefs.appendChild(filt);
            wrap.setAttribute('filter', `url(#${fId})`);
          }
          wrap.appendChild(copy);
          parentG.appendChild(wrap);
        }
        parentG.appendChild(el);
      };

      const bidi = runBidi(node.parentElement);
      // Emit one run, positioned at its own line box `r`, which was read in the layout
      // `at` was read in. Used per visual line.
      const placeLine = async (lineText: string, r: DOMRect, at: Origin) => {
        lineText = applyTextTransform(lineText, nodeStyle.textTransform);
        const x = r.left - at.left;
        const top = r.top - at.top;
        const direction = lineDirection(bidi, lineText);
        const rtl = direction === 'rtl';
        const ordered = rtl || hasRtlText(lineText);
        let noFileFallback = Boolean(textApi) && !vf && isUnregisteredAskedFace(nodeStyle.fontFamily, vf);
        // bidi-override reverses the characters themselves, which a shaper does not do.
        if (vectorise && !(bidi.override && ordered)) {
          try {
            // `notdef` > 0 means this face has no glyph for something in the run - 
            // outlining would draw tofu, so keep the <text> fallback instead.
            const shaped = await textApi!.toPath({ text: lineText, fontUrl: fontUrl!, fontSize: fontSizePx, features: features as string[], letterSpacing, variations: vf!.variations, fallbackFonts: vf!.fallbacks, ...(ordered ? { direction } : {}) });
            const { d, notdef, advanceWidth } = shaped;
            if (d && !notdef) {
              if (shouldUsePageFaceForNoFile(nodeStyle.fontFamily, vf, advanceWidth, r.width, fontSizePx)) {
                noFileFallback = true;
              } else {
                const { ascent, descent } = ctx.fontMetrics(nodeStyle, fontSizePx);
                const by = textBaselineY(top, r.height, ascent, descent);
                const p = document.createElementNS(NS, 'path');
                p.setAttribute('d', d);
                p.setAttribute('transform', `translate(${n2(rtl ? r.right - at.left - advanceWidth : x)},${n2(by)})`);
                const ramp = gradientFill(at);
                if (ramp) p.setAttribute('fill', ramp(rtl ? r.right - at.left - advanceWidth : x, by));
                else if (fillAttr) p.setAttribute('fill', fillAttr);
                if (alphaAttr && !ramp) p.setAttribute('fill-opacity', alphaAttr);
                for (const [k, v] of strokeAttrs) p.setAttribute(k, v);
                appendWithShadows(p);
                recordTextEmission(report, nodeStyle.fontFamily, 'outlined', vf, shaped);
                return;
              }
            }
          } catch (e) {
            ctx.log?.('warn', `svg: text-to-path failed, using <text> - ${(e as Error).message}`);
          }
        }
        const t = document.createElementNS(NS, 'text');
        // SVG text defaults to left to right, whatever the page around it did. A
        // right-to-left line states its direction, which keeps a closing full stop or a
        // Latin word where the browser put it, and is anchored at its right edge.
        t.setAttribute('x',                 String(n2(rtl ? r.right - at.left : x)));
        if (rtl) t.setAttribute('direction', 'rtl');
        if (bidi.override && ordered) t.setAttribute('unicode-bidi', 'bidi-override');
        t.setAttribute('y',                 String(n2(top)));
        t.setAttribute('dominant-baseline', 'text-before-edge');
        t.setAttribute('font-size',         nodeStyle.fontSize);
        t.setAttribute('font-weight',       nodeStyle.fontWeight);
        t.setAttribute('font-style',        nodeStyle.fontStyle);
        t.setAttribute('font-family',       exportFontFamily(nodeStyle.fontFamily));
        if (nodeStyle.letterSpacing && nodeStyle.letterSpacing !== 'normal') {
          t.setAttribute('letter-spacing', nodeStyle.letterSpacing);
        }
        const ramp = gradientFill(at);
        if (ramp) t.setAttribute('fill', ramp());
        else if (fillAttr) t.setAttribute('fill', fillAttr);
        if (alphaAttr && !ramp) t.setAttribute('fill-opacity', alphaAttr);
        for (const [k, v] of strokeAttrs) t.setAttribute(k, v);
        t.textContent = lineText;
        appendWithShadows(t);
        if (under) t.setAttribute('aria-hidden', 'true');
        recordTextEmission(report, nodeStyle.fontFamily, 'live', noFileFallback ? { reportWhy: 'no-file' } : undefined);
      };

      // Draw underline / strikethrough as filled rects spanning the line box, in the
      // run's own colour - text-decoration is otherwise dropped by the vector walk.
      const drawDeco = (r: DOMRect, at: Origin) => {
        if (!fillAttr || (!deco.u && !deco.s)) return;
        const x = r.left - at.left;
        const top = r.top - at.top;
        const { ascent, descent } = ctx.fontMetrics(nodeStyle, fontSizePx);
        const by = textBaselineY(top, r.height, ascent, descent);
        const thick = Math.max(0.75, fontSizePx * 0.06);
        const bar = (yc: number) => {
          const rect = document.createElementNS(NS, 'rect');
          rect.setAttribute('x', String(n2(x)));
          rect.setAttribute('y', String(n2(yc - thick / 2)));
          rect.setAttribute('width', String(n2(r.width)));
          rect.setAttribute('height', String(n2(thick)));
          const ramp = gradientFill(at);
          rect.setAttribute('fill', ramp ? ramp() : fillAttr);
          if (alphaAttr && !ramp) rect.setAttribute('fill-opacity', alphaAttr);
          parentG.appendChild(rect);
        };
        if (deco.u) bar(by + fontSizePx * 0.11);   // just below the baseline
        if (deco.s) bar(by - fontSizePx * 0.28);   // through the x-height
      };

      // Split on explicit newlines first, then on soft wraps within each segment
      // (CSS-wrapped text has no '\n'). Each visual line is shaped and placed on
      // its own baseline; without this a wrapped run collapses onto one line.
      const segs = text.split('\n');
      let offset = 0;
      for (const seg of segs) {
        if (seg.trim().length > 0) {
          // Every line's box is read now, before placeLine's awaits, with the origin of the
          // same layout: a root the page moves during the walk must not move a line.
          const sized = (line: VisualLine): boolean => line.rect.width > 0.5 && line.rect.height > 0.5;
          for (const { line: piece, at } of measuredLines(node, offset, offset + seg.length, bidi, rootRect, sized)) {
            await placeLine(piece.text, piece.rect, at);
            drawDeco(piece.rect, at);
          }
        }
        offset += seg.length + 1; // +1 for the '\n'
      }

    } else if (node.nodeType === 1) {
      const element = node as Element;
      if (element.tagName.toLowerCase() === 'br') return;
      // The clipped span an emoji placement keeps its characters in (see the same
      // skip in export-svg-walker.ts). Absolute positioning already blockifies it,
      // so the display gate below catches it today; saying it outright means a
      // later change to that gate cannot put the raw characters back in the file.
      if (element.classList.contains('lolly-emoji-text')) return;
      const s = window.getComputedStyle(element);
      if (s.display === 'none') return;
      // A <slot> has no box (`display: contents`): in the flattened tree its assigned
      // nodes sit in this line, so the walk reads through the slot to them. A slot
      // styled with a box of its own is visited by visitSvgNode, which draws its text.
      if (ctx.flatTree && element instanceof HTMLSlotElement && s.display === 'contents') {
        for (const child of flatTextChildren(element)) await walk(child, s, mergeDeco(deco, decoFlags(s)));
        return;
      }
      // Non-replaced `display: inline` only. Anything with a box of its own - 
      // inline-block, inline-flex, an <input>, an inline <svg> - is visited by
      // visitSvgNode, which paints its background, border and text as a unit.
      // Descending into it here as well would draw its text a second time.
      if (s.display !== 'inline' || isReplaced(element)) return;
      const cd = mergeDeco(deco, decoFlags(s));
      // An inline shadow host renders its shadow tree, not its light children.
      const kids = ctx.flatTree && element.shadowRoot ? element.shadowRoot.childNodes : node.childNodes;
      for (const child of kids) await walk(child, s, cd);
    }
  }
  const top = ctx.flatTree ? flatTextChildren(blockEl) : Array.from(blockEl.childNodes);
  for (const child of top) await walk(child, blockStyle, decoFlags(blockStyle));
}

/**
 * A block's text in the flattened tree. A shadow host's light children render only
 * where a `<slot>` places them, inside whatever its shadow tree clips them to, so
 * the host draws none of them; the text walk reads through each slot (it has no
 * box, `display: contents`) to what is assigned to it, or to its fallback content
 * when nothing is. Reading the light tree from the host drew a screen-reader-only
 * label that a component hides in its shadow tree ("Log in" on MDN, one letter
 * per line) at the spot its unclipped layout gave the label.
 */
function flatTextChildren(n: ParentNode): Node[] {
  if (n instanceof Element && n.shadowRoot) return [];
  if (n instanceof HTMLSlotElement) {
    const assigned = n.assignedNodes({ flatten: true });
    return assigned.length ? assigned : Array.from(n.childNodes);
  }
  return Array.from(n.childNodes);
}

/** Elements whose box is drawn by the UA rather than by their children: replaced
 *  content and form controls. They default to `display: inline` but are atomic - 
 *  the inline text walk has nothing to find inside them. */
const REPLACED = new Set(['img', 'svg', 'canvas', 'video', 'audio', 'iframe', 'object', 'embed',
                          'input', 'select', 'textarea', 'progress', 'meter']);
export function isReplaced(el: Element): boolean {
  return REPLACED.has(el.tagName.toLowerCase());
}

/**
 * The PDF walker's inline pass (renderInlineContent in export.ts) asks this first about
 * every element it meets, and stops there when the answer is true.
 *
 * - A `<br>` adds nothing: the line break shows in the text nodes' own positions.
 * - The clipped span an emoji placement keeps its characters in (EMOJI_TEXT_CLASS in
 *   engine/src/emoji-dom.ts) is never painted, because the placement's artwork stands
 *   in for those characters. Absolute positioning already blockifies the span, so the
 *   pass's display gate would stop there too; the explicit test keeps the characters
 *   out of the file if that gate changes, as in the SVG walk above.
 * - An `<svg>` nested in inline flow is a picture with no other owner. The walker's
 *   block loop visits only a block's own children, so a direct `<svg>` child is drawn
 *   there, while the artwork of an emoji placement (a display:block `<svg>` inside the
 *   placement's inline-block span) used to be dropped from every PDF. `drawBox` is the
 *   walker's own element painter, the same one that draws a direct `<svg>` child and a
 *   Design path box after Convert to paths, so the emoji keep the set's vector artwork.
 * - A box that is not inline-level, nested in inline flow, has no other owner either:
 *   the pass descends only through inline-level elements. A placement inside an
 *   inline-flex wrapper is the case in point, because a flex item is blockified. The
 *   SVG walker visits these through visitThroughInline; drawBox does the same here.
 * - An inline-block or inline-flex box that paints a box of its own (a fill, a background
 *   image, a border or a shadow) is drawn by `drawBox` too, wherever it sits in the line,
 *   which paints the box and then its text and pseudo-content. The block loop leaves
 *   these boxes to this pass, and this pass used to descend for their text alone, so a
 *   `<button>` printed its label without its fill: white words on Claim's pale page. The
 *   SVG walker visits every inline-block as a box (hasOwnBox in export-svg-walker.ts).
 *   One that paints no box keeps the text-only path, and its bytes.
 *
 * A block's other children are left to the block loop and to this pass as before, and so
 * is anything inside an `<svg>`, which belongs to that picture and its painter.
 */
export async function pdfInlineNonText(el: Element, blockEl: Node, drawBox: (box: Element) => Promise<void>): Promise<boolean> {
  const tag = el.tagName.toLowerCase();
  if (tag === 'br' || el.classList.contains('lolly-emoji-text')) return true;
  const parent = el.parentNode as Element | null;
  if (parent?.namespaceURI === 'http://www.w3.org/2000/svg') return false;
  if (paintedInlineBox(el)) { await drawBox(el); return true; }
  if (parent === blockEl) return false;
  if (tag !== 'svg') {
    const display = getComputedStyle(el).display;
    if (display === 'none' || display === 'contents' || INLINE_LEVEL.has(display)) return false;
  }
  await drawBox(el);
  return true;
}

/** The displays the PDF inline pass descends through. */
const INLINE_LEVEL = new Set(['inline', 'inline-block', 'inline-flex']);

/** An inline-block or inline-flex box, other than a picture, whose own style paints a box. */
function paintedInlineBox(el: Element): boolean {
  if (isReplaced(el)) return false;
  const style = getComputedStyle(el);
  return (style.display === 'inline-block' || style.display === 'inline-flex') && stylePaintsBox(style);
}

/** How the browser ordered the text in this element: its direction and any override. */
export interface RunBidi { direction: TextRunDirection; override: boolean; plaintext: boolean }

/**
 * The bidi context a text node's parent gives its text, read from the browser's computed
 * style, so `dir` on any ancestor, `dir="auto"` and CSS `direction` all arrive resolved.
 * An inline element with no `unicode-bidi` does not open a context of its own: its
 * `direction` only takes effect with one, so the answer comes from further up.
 */
export function runBidi(el: Element | null): RunBidi {
  for (let cur = el; cur; cur = cur.parentElement ?? ((cur.getRootNode() as ShadowRoot).host ?? null)) {
    const s = getComputedStyle(cur);
    const ub = s.unicodeBidi || 'normal';
    if (ub !== 'normal' || (s.display !== 'inline' && s.display !== 'contents')) {
      return { direction: s.direction === 'rtl' ? 'rtl' : 'ltr', override: ub.includes('override'), plaintext: ub === 'plaintext' };
    }
  }
  return { direction: 'ltr', override: false, plaintext: false };
}

/** The direction text is ordered in. `plaintext` takes that per paragraph from the text. */
export function lineDirection(bidi: RunBidi, text: string): TextRunDirection {
  return bidi.plaintext ? firstStrongDirection(text) : bidi.direction;
}

/**
 * A line of a text node as the pieces the browser placed. Mostly that is one piece: a
 * line of Arabic with a Latin word in it is shaped whole and comes out in the same
 * order. It stops being one piece when something else sits inside the line: in
 * `<p dir="rtl">Hello <b>World</b> again.</p>` the last text node has "again" to the
 * right of the bold word and the full stop to the left of "Hello", so its box spans
 * the bold word and no single run fits that box. Each stretch then takes the browser's
 * place for that stretch. Left-to-right text never reaches any of this.
 */
export function bidiPieces(node: Node, line: VisualLine, bidi: RunBidi): VisualLine[] {
  if (lineDirection(bidi, line.text) !== 'rtl' && !hasRtlText(line.text)) return [line];
  const probe = document.createRange();
  probe.setStart(node, line.start);
  probe.setEnd(node, line.end);
  const boxes = Array.from(probe.getClientRects()).filter((b) => b.width > 0 && b.height > 0).sort((a, b) => a.left - b.left);
  if (!boxes.some((b, i) => i > 0 && b.left - boxes[i - 1]!.right > 1)) return [line];
  const spans = new Map<DOMRect, { start: number; end: number }>();
  const full = node.textContent as string;
  for (let at = line.start; at < line.end;) {
    const next = at + String.fromCodePoint(full.codePointAt(at)!).length;
    probe.setStart(node, at);
    probe.setEnd(node, next);
    const r = probe.getClientRects()[0];
    const box = r && (boxes.find((b) => r.left + r.width / 2 >= b.left - 0.5 && r.left + r.width / 2 <= b.right + 0.5) ?? boxes[0]);
    if (box) {
      const span = spans.get(box);
      if (span) span.end = next; else spans.set(box, { start: at, end: next });
    }
    at = next;
  }
  const pieces: VisualLine[] = [];
  for (const span of spans.values()) {
    const slice = full.slice(span.start, span.end);
    const start = span.start + slice.length - slice.trimStart().length;
    const end = span.end - (slice.length - slice.trimEnd().length);
    if (end <= start) continue;
    probe.setStart(node, start);
    probe.setEnd(node, end);
    pieces.push({ text: full.slice(start, end), rect: probe.getBoundingClientRect(), start, end });
  }
  return pieces.length ? pieces : [line];
}

export interface VisualLine { text: string; rect: DOMRect; start: number; end: number }

/**
 * The visual lines of `node`'s [start, end), each split into its bidi pieces, with the
 * export root's origin read in the same layout. Every box is read in this one call, so a
 * caller that awaits between lines still subtracts each box from the origin of the layout
 * the box was read in (export-origin.ts). `keep` drops a visual line before it is split.
 */
export function measuredLines(node: Node, start: number, end: number, bidi: RunBidi, origin: Origin, keep?: (line: VisualLine) => boolean): Array<{ line: VisualLine; at: Origin }> {
  const pieces = visualLines(node, start, end).filter((line) => !keep || keep(line)).flatMap((line) => bidiPieces(node, line, bidi));
  const at = originNow(origin);
  return pieces.map((line) => ({ line, at }));
}

// Split a text node's [start,end) offset range into visual lines, so CSS soft
// wrapping (which inserts no '\n') is honoured. We walk characters and start a
// new line whenever a glyph's top jumps; each line's edge whitespace is trimmed
// so its rect.left aligns with the first rendered glyph (collapsed leading spaces
// would otherwise shift the shaped run). Returns [{ text, rect, start, end }] per line.
export function visualLines(node: Node, start: number, end: number): VisualLine[] {
  const probe = document.createRange();
  const breaks = [start];
  let prevTop: number | null = null;
  for (let i = start; i < end; i++) {
    probe.setStart(node, i);
    probe.setEnd(node, i + 1);
    const rects = probe.getClientRects();
    if (!rects.length) continue; // collapsed whitespace contributes no box
    const top = rects[rects.length - 1]!.top;
    if (prevTop === null) prevTop = top;
    else if (Math.abs(top - prevTop) > 0.5) { breaks.push(i); prevTop = top; }
  }
  breaks.push(end);

  const full = node.textContent as string;
  const out: VisualLine[] = [];
  for (let k = 0; k + 1 < breaks.length; k++) {
    let s = breaks[k]!, e = breaks[k + 1]!;
    const slice = full.slice(s, e);
    s += slice.length - slice.replace(/^\s+/, '').length; // drop leading ws
    e -= slice.length - slice.replace(/\s+$/, '').length; // drop trailing ws
    if (e <= s) continue;
    probe.setStart(node, s);
    probe.setEnd(node, e);
    out.push({ text: full.slice(s, e), rect: probe.getBoundingClientRect(), start: s, end: e });
  }
  return out;
}

