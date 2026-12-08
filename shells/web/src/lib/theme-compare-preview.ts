// SPDX-License-Identifier: MPL-2.0
/**
 * Offscreen WYSIWYG artwork thumbnail renderer for the Compare looks sheet.
 *
 * Snapshots the live mounted tool's input values (preserving token links,
 * communication kind, brand member, partner kit, and emoji style), resolves the
 * active artboard or page and canvas dimensions, and renders each candidate
 * `ThemeSelection` through `renderRowToBlob` in a serialized queue so main-thread
 * rasterisation, WebGL contexts, and `tool:ready` handshakes never collide.
 */
import type { EmojiStyleV1 } from '@lolly-tools/core';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { emojiParams } from '../../../../engine/src/emoji-style.ts';
import { tokenRestoreRefsOf, type InputModelItem, type InputValue } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { Unit } from '../../../../engine/src/units.ts';
import { isExportable } from '../bridge/tool-loader.ts';
import type { DocumentThemePreview, ThemeSelection } from './document-theme.ts';
import { addressedFramePage, exportTargetNode } from './export-target.ts';
import { pieceKit } from './partner-kit-state.ts';
import { coverFormats, displayFormatOf, rasterFormatOf } from './preview-formats.ts';

const PHYSICAL_INCHES: Readonly<Record<string, number>> = {
  in: 1,
  mm: 25.4,
  cm: 2.54,
  pt: 72,
};
const VALID_UNITS: ReadonlySet<Unit> = new Set(['px', 'mm', 'cm', 'in', 'pt']);
const PREVIEW_LONG_SIDE_PX = 960;
const FAST_SETTLE_MS = 120;

export interface ThemeComparePreviewSource {
  host: HostV1;
  manifest: ToolManifest;
  runtime: {
    getModel(): InputModelItem[];
    readonly communication?: string;
    readonly member?: string;
    readonly emoji?: { readonly style: EmojiStyleV1 | null };
  };
  /** Live canvas element (`#tool-canvas` or `#tool-content`). */
  canvas(): HTMLElement | null;
  /** Live stage container (`#tool-stage`), used to inspect `.pagestrip` active slide. */
  stage?(): HTMLElement | null;
  /** Export actions container, used to read user-configured export dimensions when present. */
  actions?(): HTMLElement | null;
}

/**
 * Pick a crisp `<img>`-compatible preview format for a tool manifest, or null when
 * the tool is render-only or exports no displayable visual format.
 *
 * Prefers a raster format (`png`/`jpg`/`jpeg`/`webp`) so `applyBrandVars` (`--brand-*`
 * CSS custom properties) and loaded brand fonts bake cleanly into pixels. Falls back
 * to `svg` for HTML-rooted vector-only tools (`doc-studio`, `multi-page-pdf`).
 */
export function pickThemeCompareFormat(manifest: ToolManifest): string | null {
  if (!isExportable(manifest)) return null;
  const formats = coverFormats({ formats: manifest.render?.formats, galleryArt: manifest.galleryArt });
  return rasterFormatOf(formats) ?? displayFormatOf(formats);
}

function toUnit(raw: string | undefined): Unit {
  return raw && VALID_UNITS.has(raw as Unit) ? (raw as Unit) : 'px';
}

function snapshotLiveValues(source: ThemeComparePreviewSource): Record<string, InputValue> {
  const model = source.runtime.getModel();
  const rawEntries: Record<string, InputValue> = {};
  for (const item of model) rawEntries[item.id] = item.value;
  const values = structuredClone(rawEntries);
  const links = tokenRestoreRefsOf(model);
  if (Object.keys(links).length > 0) values.__tokenLinks = links;
  if (source.runtime.communication) values.__communication = source.runtime.communication;
  if (source.runtime.member) values.__member = source.runtime.member;
  if (source.runtime.emoji?.style) values.__emoji = emojiParams(source.runtime.emoji.style);
  const kit = pieceKit(source.runtime);
  if (kit) values.__partnerKit = { id: kit.id, revision: kit.revision };
  return values;
}

interface ResolvedTargetPlan {
  page?: string;
  previewPage: boolean;
  width?: number;
  height?: number;
  unit?: Unit;
  dpi?: number;
  aspectRatio?: number;
  hasMedia: boolean;
}

function resolveTargetPlan(source: ThemeComparePreviewSource, format: string): ResolvedTargetPlan {
  const liveCanvas = source.canvas();
  const liveStage = source.stage?.() ?? null;
  const actionsEl = source.actions?.() ?? null;
  const hasMedia = Boolean(
    liveCanvas?.querySelector('img, video, [data-lottie-src], [data-lolly-studio], [data-lolly-scene]'),
  );

  // 1. Active Design artboard (`data-fc-active-frame` on the live canvas).
  const activeFrame = liveCanvas?.dataset.fcActiveFrame?.trim() || '';
  if (activeFrame) {
    const pageEl = addressedFramePage(liveCanvas, format, activeFrame);
    if (pageEl) {
      const w = pageEl.offsetWidth;
      const h = pageEl.offsetHeight;
      return {
        page: activeFrame,
        previewPage: false,
        aspectRatio: w > 0 && h > 0 ? w / h : undefined,
        hasMedia,
      };
    }
  }

  // 2. Active slide in a paged tool's filmstrip (`.pagestrip-thumb.is-active`).
  if (liveStage) {
    const thumbs = [...liveStage.querySelectorAll<HTMLElement>('.pagestrip-thumb')];
    const activeIdx = thumbs.findIndex((el) => el.classList.contains('is-active'));
    if (activeIdx >= 0) {
      const candidate = String(activeIdx + 1);
      const pageEl = addressedFramePage(liveCanvas, format, candidate);
      if (pageEl) {
        const w = pageEl.offsetWidth;
        const h = pageEl.offsetHeight;
        return {
          page: candidate,
          previewPage: false,
          aspectRatio: w > 0 && h > 0 ? w / h : undefined,
          hasMedia,
        };
      }
    }
  }

  // 3. First `[data-pdf-page]` when the canvas lays out pages without an addressed active one.
  const firstPage = liveCanvas?.querySelector<HTMLElement>('[data-pdf-page]') ?? null;
  if (firstPage) {
    const w = firstPage.offsetWidth;
    const h = firstPage.offsetHeight;
    return {
      previewPage: true,
      aspectRatio: w > 0 && h > 0 ? w / h : undefined,
      hasMedia,
    };
  }

  // 4. Single-canvas tool: match user-configured export dimensions or live CSS canvas dimensions.
  const targetEl = exportTargetNode(liveCanvas) ?? liveCanvas;
  const rawW = parseFloat(actionsEl?.querySelector<HTMLInputElement>('[data-action="export-width"]')?.value ?? '');
  const rawH = parseFloat(actionsEl?.querySelector<HTMLInputElement>('[data-action="export-height"]')?.value ?? '');
  const unit = toUnit(actionsEl?.querySelector<HTMLSelectElement>('[data-action="export-unit"]')?.value);
  const rawDpi = parseFloat(actionsEl?.querySelector<HTMLInputElement>('[data-action="export-dpi"]')?.value ?? '');
  if (rawW > 0 && rawH > 0) {
    const perInch = PHYSICAL_INCHES[unit];
    if (perInch) {
      const longestInches = Math.max(rawW, rawH) / perInch;
      const cappedDpi = Math.min(
        rawDpi > 0 ? rawDpi : 300,
        Math.max(72, Math.ceil(PREVIEW_LONG_SIDE_PX / Math.max(longestInches, 0.1))),
      );
      return {
        previewPage: true,
        width: rawW,
        height: rawH,
        unit,
        dpi: cappedDpi,
        aspectRatio: rawW / rawH,
        hasMedia,
      };
    }
    return {
      previewPage: true,
      width: rawW,
      height: rawH,
      unit: 'px',
      aspectRatio: rawW / rawH,
      hasMedia,
    };
  }

  const cssW = (targetEl?.offsetWidth ?? 0) > 0 ? targetEl!.offsetWidth : source.manifest.render.width;
  const cssH = (targetEl?.offsetHeight ?? 0) > 0 ? targetEl!.offsetHeight : source.manifest.render.height;
  if (cssW > 0 && cssH > 0) {
    return {
      previewPage: true,
      width: cssW,
      height: cssH,
      unit: 'px',
      aspectRatio: cssW / cssH,
      hasMedia,
    };
  }
  return { previewPage: true, hasMedia };
}

/**
 * Build a serialized offscreen preview renderer for `createDocumentThemeController`,
 * or `undefined` when the tool does not export a displayable visual format (leaving
 * the Compare looks modal on its swatch fallback).
 */
export function createThemeComparePreviewer(
  source: ThemeComparePreviewSource,
): ((selection: ThemeSelection, signal?: AbortSignal) => Promise<DocumentThemePreview | null>) | undefined {
  const primaryFormat = pickThemeCompareFormat(source.manifest);
  if (!primaryFormat) return undefined;

  let queue: Promise<void> = Promise.resolve();

  return (selection: ThemeSelection, signal?: AbortSignal): Promise<DocumentThemePreview | null> => {
    if (signal?.aborted) return Promise.resolve(null);
    return new Promise<DocumentThemePreview | null>((resolve) => {
      const run = async (): Promise<void> => {
        if (signal?.aborted) {
          resolve(null);
          return;
        }
        try {
          const { renderRowToBlob } = await import('../pro/render-export.ts');
          if (signal?.aborted) {
            resolve(null);
            return;
          }
          const values = snapshotLiveValues(source);
          const plan = resolveTargetPlan(source, primaryFormat);
          const rendered = await renderRowToBlob(
            {
              toolId: source.manifest.id,
              savedSession: true,
              values,
              tokenSelection: { ...selection },
            },
            source.host,
            {
              format: primaryFormat,
              width: plan.width,
              height: plan.height,
              unit: plan.unit,
              dpi: plan.dpi,
              page: plan.page,
              previewPage: plan.previewPage,
              watermark: false,
              embedMeta: false,
              thumbnail: true,
              c2pa: false,
              madeWith: false,
              settleMs: plan.hasMedia || source.manifest.singleInstance ? undefined : FAST_SETTLE_MS,
              signal,
            },
          );
          if (signal?.aborted) {
            resolve(null);
            return;
          }
          resolve({
            blob: rendered.blob,
            format: rendered.format,
            ...(plan.aspectRatio ? { aspectRatio: plan.aspectRatio } : {}),
          });
        } catch {
          resolve(null);
        }
      };
      queue = queue.then(run, run);
    });
  };
}
