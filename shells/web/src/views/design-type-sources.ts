// SPDX-License-Identifier: MPL-2.0
/**
 * Where the display type checks get outlines and pixels in the browser (plan 399, M1).
 *
 * Outlines come from the same place a vector export gets them: the font registry
 * resolves the rendered run to a font file, and `host.text.toPath` shapes the line
 * with that file, its variations, tracking and features. So the gap the check reads is
 * the gap an SVG or PDF will carry. Pixels come from the export bridge's own raster
 * of the canvas, taken small.
 *
 * Both are built once per mounted tool and handed to the Design checks as options.
 * Each answers null when it cannot answer, and the check that needed the answer is
 * skipped.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { RgbaImage } from '@lolly/engine';
import { lazyModule } from '../lib/lazy-module.ts';
import { featureSettingsToHb, letterSpacingPx } from '../bridge/text-svg.ts';
import { flatExportNode } from './tool-action-helpers.ts';
import type { MountedOutlineResolver, MountedPixelReader, MountedPixels } from './design-type-audit.ts';

/** The long side of the picture taken for the small-size check: four times the thumbnail. */
export const TYPE_PICTURE_LONG_SIDE = 640;
/** A page with more elements than this is not photographed for the check. */
const TYPE_PICTURE_MAX_ELEMENTS = 4000;

const loadRegistry = lazyModule(() => import('../bridge/font-registry.ts'));

export interface DisplayTypeSources {
  outlineText?: MountedOutlineResolver;
  readPixels?: MountedPixelReader;
}

/** 32-bit FNV-1a of a string, as a key for "the same painted page". */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${text.length}:${h >>> 0}`;
}

async function decode(blob: Blob): Promise<RgbaImage | null> {
  if (typeof createImageBitmap !== 'function') return null;
  const bitmap = await createImageBitmap(blob);
  try {
    const { width, height } = bitmap;
    const surface =
      typeof OffscreenCanvas === 'function'
        ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement('canvas'), { width, height });
    const context = surface.getContext('2d', { willReadFrequently: true }) as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    if (!context) return null;
    context.drawImage(bitmap, 0, 0);
    return { width, height, data: context.getImageData(0, 0, width, height).data };
  } finally {
    bitmap.close?.();
  }
}

const built = new WeakMap<HostV1, DisplayTypeSources>();

/** The outline and pixel sources for one host, built once. A host with no text bridge gets no outlines. */
export function displayTypeSources(host: HostV1): DisplayTypeSources {
  let sources = built.get(host);
  if (!sources) {
    sources = buildSources(host);
    built.set(host, sources);
  }
  return sources;
}

function buildSources(host: HostV1): DisplayTypeSources {
  const text = host.text;
  const outlineText: MountedOutlineResolver | undefined = text
    ? async (line) => {
        const { resolveVectorFont } = await loadRegistry();
        const font = await resolveVectorFont(
          { fontFamily: line.fontFamily, fontWeight: line.fontWeight, fontStyle: line.fontStyle },
          line.text
        );
        if (!font) return null;
        const shaped = await text.toPath({
          text: line.text,
          fontUrl: font.url,
          fontSize: line.fontSize,
          features: featureSettingsToHb(line.fontFeatureSettings).filter((feature): feature is string => feature !== null),
          letterSpacing: letterSpacingPx(line.letterSpacing),
          variations: font.variations,
          fallbackFonts: font.fallbacks,
          clusters: true,
        });
        // A run the font does not fully cover is drawn another way on export: no outline to read.
        if (!shaped.d || shaped.notdef) return null;
        return {
          d: shaped.d,
          glyphs: (shaped.clusters ?? []).map((cluster) => ({ text: line.text.slice(cluster.start, cluster.end), d: cluster.d })),
        };
      }
    : undefined;

  // One picture per painted state: the checks run again on every paint while the export
  // panel is open, and a page that has not changed must not be photographed twice. A
  // picture still being taken answers every caller, so a paint the export bridge causes
  // while photographing cannot start a second picture.
  const taken = new WeakMap<HTMLElement, { key: string; pixels: Promise<MountedPixels | null>; pending: boolean }>();
  const readPixels: MountedPixelReader = (canvas) => {
    const cached = taken.get(canvas);
    if (cached?.pending) return cached.pixels;
    const node = flatExportNode(canvas) ?? canvas;
    if (node.getElementsByTagName('*').length > TYPE_PICTURE_MAX_ELEMENTS) return Promise.resolve(null);
    const key = hash(node.outerHTML);
    if (cached?.key === key) return cached.pixels;
    const rect = node.getBoundingClientRect();
    const width = node.clientWidth;
    const height = node.clientHeight;
    const pixels = (async (): Promise<MountedPixels | null> => {
      if (!(width > 0) || !(height > 0) || !(rect.width > 0)) return null;
      const scale = Math.min(1, TYPE_PICTURE_LONG_SIDE / Math.max(width, height));
      const blob = await host.export.render(node, 'png', {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
        embedMeta: false,
        thumbnail: true,
        watermark: false,
      });
      const image = await decode(blob);
      return image ? { image, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } } : null;
    })().catch(() => null);
    const entry = { key, pixels, pending: true };
    taken.set(canvas, entry);
    void pixels.then(() => {
      entry.pending = false;
    });
    return pixels;
  };
  return { ...(outlineText ? { outlineText } : {}), readPixels };
}
