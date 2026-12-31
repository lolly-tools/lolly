// SPDX-License-Identifier: MPL-2.0
/**
 * The backdrop a raster export paints behind its root (plan 291 M3b, export-bg).
 *
 * `background: 'transparent'` asks for no backdrop: the document's own stage colour is
 * left out so the picture carries alpha. The raster path does that by overriding the
 * cloned root's CSS background. That is right when the root is the whole canvas, whose
 * background is the stage colour. It is wrong when the root is one artboard: a
 * `[data-pdf-page]` page carries its own fill (a frame's `bg`, gradient or picture), and
 * that fill is the slide's content. Design turns transparency on by default, so a
 * one-frame export (`?s=<frame>&format=png`, `lolly run <session.lolly> --export=png
 * --s=<frame>`, and the panel's per-slide fan-out) came out as a transparent PNG and a
 * black JPG while the same frame in a whole-deck export kept its colour.
 *
 * A page root therefore keeps its own paint, and the request still adds no colour behind
 * the page. Any other root behaves as before.
 *
 * A format with no transparency needs the opposite. Its encoder paints a clear pixel
 * black, so a figure on a clear stage came out of a JPG in a black box. What is clear
 * shows white paper there, under whatever the tool painted itself.
 */

/** The page marker every per-page export path selects on (bridge/export.ts, lib/export-target.ts). */
export const EXPORT_PAGE_ATTR = 'data-pdf-page';

/** True when the export root is one page (artboard) whose own fill is content. */
export function exportRootIsPage(node: unknown): boolean {
  const el = node as { hasAttribute?: (name: string) => boolean } | null | undefined;
  return typeof el?.hasAttribute === 'function' && el.hasAttribute(EXPORT_PAGE_ATTR);
}

/**
 * The dom-to-image backdrop fields for a raster export: `bgcolor` fills behind the root,
 * and `clearRoot` overrides the cloned root's own background with transparent.
 */
export function rasterBackdrop(background: string | null | undefined, rootIsPage: boolean): { bgcolor?: string; clearRoot: boolean } {
  if (background === 'transparent') return { clearRoot: !rootIsPage };
  if (background != null) return { bgcolor: background, clearRoot: false };
  return { clearRoot: false };
}

/** Writes `rasterBackdrop`'s answer for the export root onto dom-to-image options. */
export function applyRasterBackdrop(result: { bgcolor?: string; style: { background?: string } }, background: string | null | undefined, root: unknown): void {
  const backdrop = rasterBackdrop(background, exportRootIsPage(root));
  if (backdrop.clearRoot) result.style.background = 'transparent';
  if (backdrop.bgcolor != null) result.bgcolor = backdrop.bgcolor;
}

/** The ground of a picture in a format with no transparency, where nobody asked for a colour. */
export const PAPER = '#ffffff';

/** The same paper once the pixels are PQ code values: SDR white, 203 nits, so it does not glow. */
export const PQ_PAPER = '#949494';

/** The ground of a format with no transparency: the colour that was asked for, else paper. */
export function opaqueGround(background: string | null | undefined): string {
  return background && background !== 'transparent' ? background : PAPER;
}

/**
 * Lay a ground under a finished capture. It goes in behind the pixels already there, so
 * an opaque picture keeps every one of them exactly. dom-to-image's `bgcolor` would not
 * do: it also replaces the background the captured root paints for itself.
 */
export function layGround(canvas: HTMLCanvasElement, color: string): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}
