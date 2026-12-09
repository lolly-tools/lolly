// SPDX-License-Identifier: MPL-2.0
/**
 * Checks that only the mounted Design render can answer honestly.
 *
 * The portable `inspectDesignV1` report owns document structure. This module owns
 * browser layout: actual overflow after shaping/text-fit, computed foreground and
 * background colours, and whether the vector-export font registry can resolve the
 * rendered run. It is read-only and web-shell-specific by design.
 */

import type { DesignInspectionV1, DesignLayerInspectionV1 } from '@lolly-tools/core/design-v1';
import { renderedFontRuns } from '../bridge/font-coverage.ts';
import { auditDisplayType } from './design-type-audit.ts';
import type { DisplayTypeEvidence, DisplayTypeLayer, MountedOutlineResolver, MountedPixelReader } from './design-type-audit.ts';

export type { MountedOutlineResolver, MountedPixelReader } from './design-type-audit.ts';

export type MountedDesignFindingId =
  | 'design.text.overflow'
  | 'design.text.contrast-low'
  | 'design.text.contrast-review'
  | 'design.font.unembeddable'
  | 'design.type.ink-misaligned'
  | 'design.type.pair-gap'
  | 'design.type.small-size';

export interface MountedDesignFinding {
  id: MountedDesignFindingId;
  severity: 'warn' | 'info';
  path: string;
  /** Structured values let the shell translate at presentation time without
   * parsing the English fallback message. */
  evidence: {
    name: string;
    reason?: 'complex-background' | 'unresolved-colours';
    ratio?: string;
    minimum?: string;
    family?: string;
    /** The second layer of a display type finding about two layers. */
    other?: DisplayTypeEvidence['other'];
    edge?: DisplayTypeEvidence['edge'];
    px?: string;
    pair?: string;
    spacing?: DisplayTypeEvidence['spacing'];
    stroke?: string;
  };
  /** Stable English fallback for non-translating consumers and diagnostics. */
  message: string;
  layerId: string;
}

export interface MountedDesignAudit {
  findings: MountedDesignFinding[];
  checked: {
    overflow: number;
    contrast: number;
    fonts: number;
    /** Display-size layers whose ink was measured against the others. */
    inkAlignment: number;
    /** Lines of display type whose letter gaps were compared. */
    pairGaps: number;
    /** 1 when the title was read at thumbnail size. */
    smallSize: number;
  };
  manualContrastReview: number;
}

export interface MountedFontStyle {
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
}

/** A rendered run's element, for its `lang`, and the canvas that holds the run. */
export interface MountedFontPlace {
  at: Element;
  root: Element;
}

/** `true` when the fonts an export draws the run with cover every character of the run. */
export type MountedFontResolver = (style: MountedFontStyle, text: string, place?: MountedFontPlace) => Promise<boolean>;

export interface MountedDesignAuditOptions {
  /** The same resolver SVG/PDF text outlining uses. `true` means real font bytes
   * cover the run, the bundled fallback fonts included; absent means font readiness
   * is left unchecked. */
  resolveFont?: MountedFontResolver;
  /** Glyph outlines of a rendered line, as an export draws them. Absent, the two
   * outline checks (ink alignment and pair gaps) are skipped. */
  outlineText?: MountedOutlineResolver;
  /** A picture of the painted canvas. Absent, the small-size check is skipped. */
  readPixels?: MountedPixelReader;
  /** Test seam for the display type checks; the default reads the browser's line boxes. */
  linesOf?: Parameters<typeof auditDisplayType>[2]['linesOf'];
  /** Test seam; the default is the browser's computed cascade. */
  styleOf?: (element: Element) => CSSStyleDeclaration;
  /** Obsolete audits stop between bounded batches and never publish partial findings. */
  isCurrent?: () => boolean;
  yield?: () => Promise<void>;
}

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

const TRANSPARENT: Rgba = { r: 0, g: 0, b: 0, a: 0 };

function parseRgb(value: string): Rgba | null {
  const input = value.trim().toLowerCase();
  if (!input || input === 'transparent') return TRANSPARENT;
  const match = input.match(
    /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)$/
  );
  if (!match) return null;
  const alphaRaw = match[4] === undefined ? 1 : Number(match[4]);
  const alpha = match[5] ? alphaRaw / 100 : alphaRaw;
  return {
    r: Math.max(0, Math.min(255, Number(match[1]))),
    g: Math.max(0, Math.min(255, Number(match[2]))),
    b: Math.max(0, Math.min(255, Number(match[3]))),
    a: Math.max(0, Math.min(1, alpha)),
  };
}

/** `front` painted over `back`. */
function over(front: Rgba, back: Rgba): Rgba {
  const a = front.a + back.a * (1 - front.a);
  if (a <= 0) return TRANSPARENT;
  return {
    r: (front.r * front.a + back.r * back.a * (1 - front.a)) / a,
    g: (front.g * front.a + back.g * back.a * (1 - front.a)) / a,
    b: (front.b * front.a + back.b * back.a * (1 - front.a)) / a,
    a,
  };
}

function luminance(colour: Rgba): number {
  const channel = (n: number): number => {
    const s = n / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(colour.r) + 0.7152 * channel(colour.g) + 0.0722 * channel(colour.b);
}

function contrastRatio(a: Rgba, b: Rgba): number {
  const one = luminance(a);
  const two = luminance(b);
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

function labelOf(layer: DesignLayerInspectionV1): string {
  return layer.name || layer.text?.trim().slice(0, 32) || layer.id;
}

function hasComplexPaint(
  box: HTMLElement,
  stop: HTMLElement,
  styleOf: (element: Element) => CSSStyleDeclaration,
  ancestorPaint: WeakMap<HTMLElement, boolean> = new WeakMap()
): boolean {
  if (
    box.querySelector(
      '.lolly-box-img, .lolly-box-video, .lolly-box-lottie, .lolly-box-anim, canvas'
    )
  )
    return true;
  for (let node: HTMLElement | null = box; node; node = node.parentElement) {
    let complex = ancestorPaint.get(node);
    if (complex === undefined) {
      const computed = styleOf(node);
      complex = Boolean(
        (computed.backgroundImage && computed.backgroundImage !== 'none') ||
        Number.parseFloat(computed.opacity) < 0.999 ||
        (computed.mixBlendMode && computed.mixBlendMode !== 'normal') ||
        (computed.filter && computed.filter !== 'none') ||
        (computed.backdropFilter && computed.backdropFilter !== 'none') ||
        (node.classList.contains('lolly-frame-page') && node.querySelector(':scope > .lolly-frame-img'))
      );
      ancestorPaint.set(node, complex);
    }
    if (complex) return true;
    if (node === stop) break;
  }
  return false;
}

/** Resolve the flat colour behind a text box from the real computed cascade. */
function flatBackground(
  box: HTMLElement,
  stop: HTMLElement,
  styleOf: (element: Element) => CSSStyleDeclaration
): Rgba | null {
  const paints: Rgba[] = [];
  for (let node: HTMLElement | null = box; node; node = node.parentElement) {
    const colour = parseRgb(styleOf(node).backgroundColor);
    if (colour && colour.a > 0) paints.push(colour);
    if (node === stop) break;
  }
  if (!paints.length) return null;
  let result = TRANSPARENT;
  for (let index = paints.length - 1; index >= 0; index--) result = over(paints[index]!, result);
  return result.a >= 0.999 ? result : null;
}

function intersects(a: DesignLayerInspectionV1, b: DesignLayerInspectionV1): boolean {
  return (
    a.bounds.x < b.bounds.x + b.bounds.width &&
    a.bounds.x + a.bounds.width > b.bounds.x &&
    a.bounds.y < b.bounds.y + b.bounds.height &&
    a.bounds.y + a.bounds.height > b.bounds.y
  );
}

function containsLayer(outer: DesignLayerInspectionV1, inner: DesignLayerInspectionV1): boolean {
  return (
    outer.bounds.x <= inner.bounds.x &&
    outer.bounds.y <= inner.bounds.y &&
    outer.bounds.x + outer.bounds.width >= inner.bounds.x + inner.bounds.width &&
    outer.bounds.y + outer.bounds.height >= inner.bounds.y + inner.bounds.height
  );
}

/** A transparent text box may be painted over a sibling rather than its ancestor.
 * Return the one honest flat-colour case (an opaque solid sibling covers the whole
 * run); anything partial, rotated or media-backed needs visual review. */
function siblingUnderlay(
  layer: DesignLayerInspectionV1,
  box: HTMLElement,
  layers: readonly DesignLayerInspectionV1[],
  elements: ReadonlyMap<string, HTMLElement>,
  styleOf: (element: Element) => CSSStyleDeclaration,
  orders: WeakMap<Element, Map<Element, number>>,
  ancestorPaint: WeakMap<HTMLElement, boolean>
): { colour?: Rgba; review: boolean } {
  const parent = box.parentElement;
  let order = parent && orders.get(parent);
  if (!order) {
    order = new Map<Element, number>();
    [...(parent?.children ?? [])].forEach((element, index) => {
      order!.set(element, index);
    });
    if (parent) orders.set(parent, order);
  }
  const zOf = (element: HTMLElement): number => {
    const value = Number.parseFloat(styleOf(element).zIndex);
    return Number.isFinite(value) ? value : 0;
  };
  const targetZ = zOf(box);
  const targetOrder = order.get(box) ?? layer.index;
  const candidates = layers
    .filter((candidate) => {
      if (
        candidate.id === layer.id ||
        candidate.kind === 'frame' ||
        candidate.hidden ||
        candidate.artboardId !== layer.artboardId ||
        !intersects(candidate, layer)
      )
        return false;
      const element = elements.get(candidate.id);
      if (!element || element.parentElement !== box.parentElement) return false;
      const z = zOf(element);
      return (
        z < targetZ || (z === targetZ && (order.get(element) ?? candidate.index) < targetOrder)
      );
    })
    .sort((a, b) => {
      const aElement = elements.get(a.id)!;
      const bElement = elements.get(b.id)!;
      return (
        zOf(bElement) - zOf(aElement) ||
        (order.get(bElement) ?? b.index) - (order.get(aElement) ?? a.index)
      );
    });

  for (const candidate of candidates) {
    const element = elements.get(candidate.id)!;
    const colour = parseRgb(styleOf(element).backgroundColor);
    const hasContent = Boolean(
      element.querySelector('.lolly-box-img, .lolly-box-text:not(:empty), svg, canvas, video')
    );
    const complex =
      hasComplexPaint(element, element, styleOf, ancestorPaint) ||
      candidate.bounds.rotation !== 0 ||
      layer.bounds.rotation !== 0;
    if (!complex && (!colour || colour.a === 0) && !hasContent) continue;
    if (!complex && colour?.a === 1 && containsLayer(candidate, layer))
      return { colour, review: false };
    return { review: true };
  }
  return { review: false };
}

function pathOf(layer: DesignLayerInspectionV1, field?: string): string {
  return `/boxes/${layer.index}${field ? `/${field}` : ''}`;
}

/** Inspect a settled, mounted Design canvas. The caller owns repaint/font timing. */
export async function auditMountedDesign(
  canvas: HTMLElement,
  documentReport: DesignInspectionV1,
  options: MountedDesignAuditOptions = {}
): Promise<MountedDesignAudit> {
  const readStyle = options.styleOf ?? ((element: Element) => getComputedStyle(element));
  const styles = new WeakMap<Element, CSSStyleDeclaration>();
  const ancestorPaint = new WeakMap<HTMLElement, boolean>();
  const orders = new WeakMap<Element, Map<Element, number>>();
  const styleOf = (element: Element) => {
    let style = styles.get(element);
    if (!style) {
      style = readStyle(element);
      styles.set(element, style);
    }
    return style;
  };
  const yieldWork = options.yield ?? (() => new Promise<void>(resolve => setTimeout(resolve, 0)));
  let deadline = performance.now() + 4;
  const current = () => {
    if (options.isCurrent?.() === false) throw new DOMException('Obsolete mounted audit', 'AbortError');
  };
  const checkpoint = async () => {
    current();
    if (performance.now() >= deadline) {
      await yieldWork();
      current();
      deadline = performance.now() + 4;
    }
  };
  const findings: MountedDesignFinding[] = [];
  const checked = { overflow: 0, contrast: 0, fonts: 0, inkAlignment: 0, pairGaps: 0, smallSize: 0 };
  const typeLayers: DisplayTypeLayer[] = [];
  const layerById = new Map<string, DesignLayerInspectionV1>();
  let manualContrastReview = 0;
  const elements = new Map<string, HTMLElement>();
  for (const element of canvas.querySelectorAll<HTMLElement>('.lolly-box[data-box-id]')) {
    const id = element.dataset.boxId;
    if (id && !elements.has(id)) elements.set(id, element);
  }
  const siblings = new Map<Element, DesignLayerInspectionV1[]>();
  for (const layer of documentReport.layers) {
    const parent = elements.get(layer.id)?.parentElement;
    if (!parent) continue;
    const group = siblings.get(parent) ?? [];
    group.push(layer);
    siblings.set(parent, group);
  }

  const fontRuns = new Map<
    string,
    {
      style: MountedFontStyle;
      text: string;
      at: Element;
      layers: DesignLayerInspectionV1[];
    }
  >();

  for (const layer of documentReport.layers) {
    await checkpoint();
    if (layer.kind !== 'text' || layer.hidden || !layer.id || !layer.text?.trim()) continue;
    const box = elements.get(layer.id);
    const text = box?.querySelector<HTMLElement>('.lolly-box-text');
    if (!box || !text) continue; // transient/not painted: do not manufacture a finding
    const name = labelOf(layer);
    typeLayers.push({ id: layer.id, name, box, text, rotated: layer.bounds.rotation !== 0 });
    layerById.set(layer.id, layer);

    if (box.clientWidth > 0 && box.clientHeight > 0) {
      checked.overflow++;
      if (text.scrollWidth > box.clientWidth + 0.5 || text.scrollHeight > box.clientHeight + 0.5) {
        findings.push({
          id: 'design.text.overflow',
          severity: 'warn',
          path: pathOf(layer, 'text'),
          evidence: { name },
          message: `Text in “${name}” is clipped at the current size.`,
          layerId: layer.id,
        });
      }
    }

    const boxColour = parseRgb(styleOf(box).backgroundColor);
    const underlay =
      boxColour?.a === 1
        ? { review: false }
        : siblingUnderlay(layer, box, siblings.get(box.parentElement!) ?? [], elements, styleOf, orders, ancestorPaint);
    if (hasComplexPaint(box, canvas, styleOf, ancestorPaint) || underlay.review) {
      manualContrastReview++;
      findings.push({
        id: 'design.text.contrast-review',
        severity: 'info',
        path: pathOf(layer, 'fg'),
        evidence: { name, reason: 'complex-background' },
        message: `Check “${name}” visually: its image or gradient background has no single contrast ratio.`,
        layerId: layer.id,
      });
    } else {
      const background = underlay.colour
        ? boxColour && boxColour.a > 0
          ? over(boxColour, underlay.colour)
          : underlay.colour
        : flatBackground(box, canvas, styleOf);
      const foreground = parseRgb(styleOf(text).color);
      if (!background || !foreground) {
        manualContrastReview++;
        findings.push({
          id: 'design.text.contrast-review',
          severity: 'info',
          path: pathOf(layer, 'fg'),
          evidence: { name, reason: 'unresolved-colours' },
          message: `Check “${name}” visually: its rendered colours could not be reduced to one contrast ratio.`,
          layerId: layer.id,
        });
      } else {
        checked.contrast++;
        const finalForeground = foreground.a < 1 ? over(foreground, background) : foreground;
        const ratio = contrastRatio(finalForeground, background);
        const computed = styleOf(text);
        const size = Number.parseFloat(computed.fontSize) || 16;
        const weight = Number.parseInt(computed.fontWeight, 10) || 400;
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        const minimum = large ? 3 : 4.5;
        if (ratio + 0.005 < minimum) {
          findings.push({
            id: 'design.text.contrast-low',
            severity: 'warn',
            path: pathOf(layer, 'fg'),
            evidence: {
              name,
              ratio: ratio.toFixed(1),
              minimum: minimum.toFixed(1),
            },
            message: `“${name}” has ${ratio.toFixed(1)}:1 contrast; this text needs at least ${minimum.toFixed(1)}:1.`,
            layerId: layer.id,
          });
        }
      }
    }

    if (options.resolveFont) for (const run of renderedFontRuns(text, styleOf)) {
      const computed = run.style;
      const style: MountedFontStyle = {
        fontFamily: computed.fontFamily ?? '',
        fontWeight: computed.fontWeight ?? '400',
        fontStyle: computed.fontStyle ?? 'normal',
      };
      // The run's language chooses between the Chinese, Japanese and Korean fonts, so
      // the same text in two languages is checked twice.
      const key = JSON.stringify([style, run.text, run.at.closest('[lang]')?.getAttribute('lang') ?? '']);
      const existing = fontRuns.get(key);
      if (existing) { if (!existing.layers.includes(layer)) existing.layers.push(layer); }
      else fontRuns.set(key, { style, text: run.text, at: run.at, layers: [layer] });
    }
  }

  if (options.resolveFont) {
    const checkedLayers = new Set<string>();
    const missingLayers = new Set<string>();
    const runs = [...fontRuns.values()];
    for (let offset = 0; offset < runs.length; offset += 8) {
      await checkpoint();
      await Promise.all(runs.slice(offset, offset + 8).map(async (run) => {
        let resolved = false;
        try {
          resolved = await options.resolveFont!(run.style, run.text, { at: run.at, root: canvas });
        } catch {
          resolved = false;
        }
        for (const layer of run.layers) checkedLayers.add(layer.id);
        if (resolved) return;
        for (const layer of run.layers) {
          if (missingLayers.has(layer.id)) continue;
          missingLayers.add(layer.id);
          const family =
            run.style.fontFamily.split(',')[0]?.replace(/["']/g, '').trim() || 'selected font';
          findings.push({
            id: 'design.font.unembeddable',
            severity: 'warn',
            path: pathOf(layer, 'font'),
            evidence: { name: labelOf(layer), family },
            message: `Font coverage could not be verified for “${labelOf(layer)}” in ${family}. Add or choose a font that covers this text before exporting; a system fallback can change on another device.`,
            layerId: layer.id,
          });
        }
      }));
    }
    checked.fonts = checkedLayers.size;
  }

  if (options.outlineText || options.readPixels) {
    try {
      const type = await auditDisplayType(canvas, typeLayers, {
        ...(options.outlineText ? { outlineText: options.outlineText } : {}),
        ...(options.readPixels ? { readPixels: options.readPixels } : {}),
        ...(options.linesOf ? { linesOf: options.linesOf } : {}),
        styleOf,
        checkpoint,
      });
      Object.assign(checked, type.checked);
      for (const finding of type.findings) {
        const layer = layerById.get(finding.layerId);
        if (!layer) continue;
        findings.push({
          id: finding.id,
          severity: finding.severity,
          path: pathOf(layer, finding.field),
          evidence: finding.evidence,
          message: finding.message,
          layerId: finding.layerId,
        });
      }
    } catch (error) {
      // Advice only: a failure here must not lose the findings above.
      if ((error as Error).name === 'AbortError') throw error;
    }
  }

  current();
  return { findings, checked, manualContrastReview };
}

export async function auditCurrentDesign(
  canvas: HTMLElement,
  report: DesignInspectionV1,
  options: MountedDesignAuditOptions
): Promise<MountedDesignAudit | null> {
  try { await canvas.ownerDocument.fonts?.ready; } catch { /* The mounted layout still answers. */ }
  try {
    return await auditMountedDesign(canvas, report, options);
  } catch (error) {
    if ((error as Error).name === 'AbortError') return null;
    throw error;
  }
}
