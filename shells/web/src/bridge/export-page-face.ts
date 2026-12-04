// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 383 M5 (D4a): decide when a text run's asked family has no font file and no
 * stand-in on this host, so PDF draws the page's face as a 300 DPI picture with hidden
 * text and SVG keeps live `<text>` rather than outlining in an unrelated fallback face.
 *
 * Registered faces (pack, platform, user, `@font-face`), declared `standsInFor` stand-ins
 * and CSS generic role stacks always return false here and stay 100% vector.
 */
import { parseFontFamilies } from '@lolly-tools/node-shell/font-faces';
import type { VectorFont } from './font-registry.ts';

/**
 * Which brand type role a CSS generic (or generic-like ui- family) stands in for.
 * Kept in this pure module so the page-walk bundle never pulls in `font-registry.ts`.
 */
export function genericFontRole(family: string): 'sans' | 'mono' | null {
  switch (family.toLowerCase()) {
    case 'monospace':
    case 'ui-monospace':
      return 'mono';
    case 'sans-serif':
    case 'system-ui':
    case 'ui-sans-serif':
      return 'sans';
    default:
      return null;
  }
}

/** Relative and absolute advance thresholds for detecting a browser-substituted face. */
export const PAGE_FACE_REL_TOLERANCE = 0.06;
export const PAGE_FACE_MIN_DIFF_PX = 2;
export const PAGE_FACE_SIZE_DIFF_RATIO = 0.15;

/**
 * Whether `fontFamilyStack` asks for a named family that has neither a registered font
 * file nor a declared `standsInFor` stand-in on this host.
 */
export function isUnregisteredAskedFace(fontFamilyStack: string, vf: VectorFont | null): boolean {
  const asked = parseFontFamilies(fontFamilyStack)[0];
  if (!asked || genericFontRole(asked) !== null) return false;
  if (!vf) return true;
  if (vf.url.startsWith('lolly-font:')) return false;
  if (vf.reportWhy === 'no-glyph') return false;
  const resolved = vf.face?.family;
  if (resolved && resolved.toLowerCase() === asked.toLowerCase()) return false;
  return true;
}

/**
 * Whether the shaper's advance disagrees meaningfully with the browser's laid-out run box,
 * indicating the browser laid the run out in a local face that the vector registry lacks.
 */
export function shapedAdvanceDisagrees(shapedAdvancePx: number, layoutWidthPx: number, fontSizePx: number): boolean {
  if (!(shapedAdvancePx > 0) || !(layoutWidthPx > 0) || !(fontSizePx > 0)) return false;
  const diff = Math.abs(shapedAdvancePx - layoutWidthPx);
  const minDiff = Math.max(PAGE_FACE_MIN_DIFF_PX, fontSizePx * PAGE_FACE_SIZE_DIFF_RATIO);
  if (diff <= minDiff) return false;
  const rel = diff / Math.max(shapedAdvancePx, layoutWidthPx);
  return rel > PAGE_FACE_REL_TOLERANCE;
}

/**
 * Plan 383 M5 (D4a) decision for one run: true only when the asked family has no
 * registered font file and no stand-in, and either nothing in the stack resolved or the
 * fallback face's shaped advance disagrees with the browser's laid-out run width.
 */
export function shouldUsePageFaceForNoFile(
  fontFamilyStack: string,
  vf: VectorFont | null,
  shapedAdvancePx: number | null,
  layoutWidthPx: number,
  fontSizePx: number,
): boolean {
  if (!isUnregisteredAskedFace(fontFamilyStack, vf)) return false;
  if (!vf) return true;
  if (shapedAdvancePx === null) return false;
  return shapedAdvanceDisagrees(shapedAdvancePx, layoutWidthPx, fontSizePx);
}
