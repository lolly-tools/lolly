// SPDX-License-Identifier: MPL-2.0

import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { showScrubReadout, hideScrubReadout } from '../components/scrub-readout.ts';
import { playScrubTick } from '../lib/sfx.ts';
import { cssEscape } from '../lib/util/escape.ts';
import { exportTargetNode } from '../lib/export-target.ts';
import type { PreparedPicture } from '../bridge/preview-store.ts';

/** Strip-scale → export → reapply wrapper shared by the tool mount and action helpers.
 *  `size` is the pixel size this export renders at, when the caller knows it: a tool whose
 *  detail follows the output is built again for it (views/tool/exporting.ts). */
export type ExportUnscaled = <T>(
  fn: (report?: (done: number, total: number) => void) => Promise<T>,
  opts?: {
    shutter?: boolean;
    detail?: string;
    onCancel?: () => void;
    size?: { width: number; height: number };
  }
) => Promise<T>;

export { exportTargetNode } from '../lib/export-target.ts';

// Flat single-image paths (copy, send-to, thumbnails): with artboards in the doc,
// capture the ACTIVE artboard's page rather than the whole canvas - the canvas rect
// is just the pasteboard there, and would leak scratch boxes and sibling boards into
// the shot (plans/142 WP-C). free-canvas stamps the active artboard's id on the
// canvas (`data-fc-active-frame`). Multi-page paths (PDF / PPTX / the still
// fan-out) keep exportTargetNode: their walkers need every [data-pdf-page].
export const flatExportNode = (c: HTMLElement | null): HTMLElement | null => {
  const root = c?.querySelector<HTMLElement>('[data-export-root]');
  if (root) return root;
  const fid = c?.dataset.fcActiveFrame;
  return (
    (fid ? c!.querySelector<HTMLElement>(`[data-pdf-page][data-frame-id="${cssEscape(fid)}"]`) : null) ??
    c
  );
};

// Adds scroll-to-change and click-drag-to-scrub to a number input.
// Dragging uses Pointer Lock once the threshold is crossed so the cursor
// wraps across screen edges and movement is truly unbounded.
// onChange fires after every value change from either interaction.
// opts.format(value) returns the label shown in the floating readout that
// appears while dragging (defaults to the bare value) - see scrub-readout.js.
// opts.step() is one tick's worth in the field's current unit (default 1) - read per
// event, since the export bar's unit select can change under a live field; the value
// is kept to that step's decimals, so a mm field scrubs by 0.1 and an in field by 0.01.
export function addScrubBehavior(
  inputEl: HTMLInputElement,
  onChange: () => void,
  opts: { format?: (value: string) => string; step?: () => number } = {}
): void {
  const format = opts.format ?? ((v: string) => String(v));
  const stepNow = (): number => {
    const s = opts.step?.();
    return s != null && s > 0 && Number.isFinite(s) ? s : 1;
  };
  const read = (v: string): number => parseFloat(v) || 0;
  const getMin = () => parseFloat(inputEl.min) || 1;
  const getMax = () => parseFloat(inputEl.max) || 99999;
  /** Snapped to the step and written with the step's decimals, so 0.1 + 0.2 is '0.3'. */
  const fmt = (v: number): string => {
    const s = stepNow();
    const dec = s >= 1 ? 0 : Math.min(6, (String(s).split('.')[1] ?? '').length);
    const out = (Math.round(v / s) * s).toFixed(dec);
    return dec ? out.replace(/\.?0+$/, '') : out;
  };
  // Not the numeric engine clamp: the bounds are read live off the field on every call.
  const clamp = (v: number): number => Math.min(getMax(), Math.max(getMin(), v));

  inputEl.addEventListener(
    'wheel',
    (e) => {
      // Only hijack the wheel to scrub the value when the field is focused; otherwise
      // let the event bubble so the surrounding panel scrolls past it normally.
      if (document.activeElement !== inputEl) return;
      e.preventDefault();
      const step = (e.shiftKey ? 10 : 1) * stepNow();
      inputEl.value = fmt(clamp(read(inputEl.value) + (e.deltaY < 0 ? step : -step)));
      onChange();
    },
    { passive: false }
  );

  let dragging = false;
  let wasDragging = false;
  let activeId: number | null = null; // the one pointer currently driving a drag

  inputEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // One scrub at a time: a second finger landing on the field mustn't reset the
    // baseline of the drag already in progress (it drove jumpy values on touch).
    if (activeId !== null) return;
    activeId = e.pointerId;
    const startX = e.clientX;
    const startVal = read(inputEl.value);
    // Touch can't lock the pointer, so the value stays hidden under the finger -
    // track the readout above the touch point; otherwise anchor it to the field.
    const isTouch = e.pointerType === 'touch';
    let accumulated = 0; // total delta once pointer lock is active
    let lastScrubVal = String(startVal); // last value we ticked on, so we tick per step
    dragging = false;
    inputEl.setPointerCapture(e.pointerId);

    // Float the live value clear of the cursor/finger while dragging.
    function showReadout(ev: PointerEvent): void {
      const text = format(inputEl.value);
      if (isTouch) showScrubReadout({ text, finger: { x: ev.clientX, y: ev.clientY } });
      else showScrubReadout({ text, anchorEl: inputEl });
    }

    function onMove(e: PointerEvent): void {
      if (e.pointerId !== activeId) return; // ignore any other pointer
      if (!dragging) {
        if (Math.abs(e.clientX - startX) < 4) return;
        dragging = true;
        document.body.style.cursor = 'ew-resize';
        // Request pointer lock so the cursor wraps at screen edges.
        // unadjustedMovement removes OS pointer acceleration for 1:1 scrubbing.
        // Skipped for touch (unsupported) - the clientX fallback drives it there.
        if (!isTouch) {
          const req = inputEl.requestPointerLock?.({ unadjustedMovement: true });
          if (req instanceof Promise) {
            req.catch(() => inputEl.requestPointerLock?.());
          }
        }
      }

      const step = (e.shiftKey ? 10 : 1) * stepNow();
      if (document.pointerLockElement === inputEl) {
        // Locked: accumulate raw movementX - no screen-edge limit.
        accumulated += e.movementX * step;
        inputEl.value = fmt(clamp(startVal + accumulated));
      } else {
        // Lock not yet active (or unavailable): fall back to clientX delta.
        const dx = e.clientX - startX;
        inputEl.value = fmt(clamp(startVal + dx * step));
        // Keep accumulated in sync so the switch to locked mode is smooth.
        accumulated = read(inputEl.value) - startVal;
      }
      if (inputEl.value !== lastScrubVal) {
        lastScrubVal = inputEl.value;
        playScrubTick();
      } // detent per step
      onChange();
      showReadout(e);
    }

    function onUp(e?: PointerEvent): void {
      // pointerup/cancel carry an event (ignore other pointers); onLockChange
      // calls onUp() with no argument to force a release.
      if (e && e.pointerId !== activeId) return;
      inputEl.removeEventListener('pointermove', onMove);
      inputEl.removeEventListener('pointerup', onUp);
      inputEl.removeEventListener('pointercancel', onUp);
      document.removeEventListener('pointerlockchange', onLockChange);
      if (document.pointerLockElement === inputEl) document.exitPointerLock();
      document.body.style.cursor = '';
      hideScrubReadout();
      if (dragging) {
        wasDragging = true;
        setTimeout(() => {
          wasDragging = false;
        }, 50);
      }
      dragging = false;
      activeId = null;
    }

    function onLockChange(): void {
      // Escape key or other external release - stop dragging cleanly.
      if (document.pointerLockElement !== inputEl) onUp();
    }

    inputEl.addEventListener('pointermove', onMove);
    inputEl.addEventListener('pointerup', onUp);
    inputEl.addEventListener('pointercancel', onUp);
    document.addEventListener('pointerlockchange', onLockChange);
  });

  // Suppress the click-to-focus that follows a drag so the cursor doesn't jump into text mode.
  inputEl.addEventListener('click', (e) => {
    if (wasDragging) {
      e.preventDefault();
      inputEl.blur();
    }
  });
}

/** The node a picture of this tool is taken of, and its laid-out size: the first
 *  page of a paged tool, the active artboard of a framed one, else the canvas. */
function previewTarget(manifest: ToolManifest, canvasEl: HTMLElement | null): { node: HTMLElement | null; width: number; height: number } {
  const firstPage = manifest.render.paged === true ? (canvasEl?.querySelector<HTMLElement>('[data-pdf-page]') ?? null) : null;
  let node = canvasEl;
  if (firstPage) node = firstPage;
  else {
    const flat = flatExportNode(canvasEl);
    if (flat && flat !== canvasEl) node = flat;
  }
  return { node, width: node?.offsetWidth || manifest.render.width || 600, height: node?.offsetHeight || manifest.render.height || 600 };
}

/** Every attempt for one picture shares the same canvas, scale and shutter.
 * Keep the iris closed if a large or unsupported SVG needs a raster instead.
 * The caller can encode that raster after the canvas is back at its normal size. */
function capturePicture<T>(
  target: ReturnType<typeof previewTarget>,
  runtime: Runtime,
  exportUnscaled: ExportUnscaled,
  shutter: boolean,
  tile: { width: number; height: number },
  vector?: (blob: Blob) => Promise<T | null>,
): Promise<{ svg: T } | { png: Blob }> {
  const { node, width, height } = target;
  return exportUnscaled(async () => {
    if (vector) {
      try {
        const source = await runtime.export(exportTargetNode(node), 'svg', { width, height, embedMeta: false, thumbnail: true });
        const svg = await vector(source);
        if (svg != null) return { svg };
      } catch { /* Try the same picture as a raster. */ }
    }
    const scale = Math.min(tile.width / width, tile.height / height);
    const png = await runtime.export(exportTargetNode(node), 'png', {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      embedMeta: false,
      thumbnail: true,
    });
    return { png };
  }, { shutter });
}

/**
 * The picture a save keeps (plan 373): the preview writer's live source. One rule
 * for every tool, whatever export format is selected: the tool's own SVG export
 * when the tool exports SVG and the result is within one entry's limit (256 KiB), otherwise a
 * raster of the same canvas through the export path, encoded by the writer
 * (lib/preview-writer.ts: WebP at 0.9 with a fidelity check, lossless where that
 * check fails, PNG where the browser has no WebP encoder). The picture records the
 * route that drew the picture. Never throws; null when no picture could be made.
 */
export async function capturePreview(
  manifest: ToolManifest,
  canvasEl: HTMLElement | null,
  runtime: Runtime,
  exportUnscaled: ExportUnscaled,
  shutter = true
): Promise<PreparedPicture | null> {
  try {
    const writer = await import('../lib/preview-writer.ts');
    const target = previewTarget(manifest, canvasEl);
    const { node } = target;
    if (manifest.id === '3d-studio' && node) {
      try {
        const { captureStudioCanvas } = await import('../lib/studio3d/mount.ts');
        const canvas = captureStudioCanvas(node);
        if (canvas) return await (await import('../lib/preview-encode.ts')).writeRaster(canvas);
      } catch { /* the ordinary export below */ }
    }
    const { PREVIEW_TILE, PREVIEW_MAX_BYTES } = await import('../../../../engine/src/session-preview.ts');
    // Reject an oversized photo by byte count before copying the blob into memory.
    const picture = await capturePicture(target, runtime, exportUnscaled, shutter, PREVIEW_TILE,
      manifest.render.formats?.includes('svg')
        ? async blob => blob.size > PREVIEW_MAX_BYTES ? null : writer.svgPicture(blob)
        : undefined);
    if ('svg' in picture) return picture.svg;
    return await (await import('../lib/preview-encode.ts')).writeRaster(picture.png);
  } catch {
    return null;
  }
}

// Cap on a vector thumbnail's raw SVG size. Dense vector output (e.g. a halftone
// with thousands of dots) can serialise to megabytes; above this we fall back to
// the raster path so a single thumbnail never bloats storage unbounded.
const SVG_THUMB_MAX_BYTES = 1_500_000;

// Upper bound on how long a save waits for its (best-effort) thumbnail render. Generous -
// a normal capture is well under a second - so it only ever fires on a render that has
// genuinely stalled, in which case the save proceeds thumbnail-less rather than hanging.
export const THUMB_CAPTURE_TIMEOUT_MS = 8000;

/**
 * A picture of the mounted canvas as a data URL, for the catalog preview build
 * (scripts/build-previews.ts reads it through `__lollyCaptureThumb`). Saved work
 * uses capturePreview above; this keeps the build's own rule (an SVG of any size
 * when asked for one, which the build then optimises, else a PNG).
 */
export async function captureThumbnail(
  manifest: ToolManifest,
  canvasEl: HTMLElement | null,
  runtime: Runtime,
  exportUnscaled: ExportUnscaled,
  format = '',
  shutter = true
): Promise<string | null> {
  const target = previewTarget(manifest, canvasEl);
  const { node } = target;
  if (manifest.id === '3d-studio' && node) {
    try {
      const { captureStudioThumbnail } = await import('../lib/studio3d/mount.ts');
      const thumbnail = captureStudioThumbnail(node);
      if (thumbnail) return thumbnail;
    } catch { /* A missing preview still gets the ordinary export fallback. */ }
  }

  // The gallery build does its own downsampling and size check. Keep the SVG
  // until then, even for large artwork and tools without a public SVG export.
  const forceVector = !!(globalThis as { __lollyForceVectorThumb?: boolean }).__lollyForceVectorThumb;
  try {
    const picture = await capturePicture(target, runtime, exportUnscaled, shutter, { width: 720, height: 560 },
      format === 'svg' || forceVector ? async blob => {
        const svg = await blob.text();
        return svg && (forceVector || svg.length <= SVG_THUMB_MAX_BYTES)
          ? `data:image/svg+xml,${encodeURIComponent(svg)}` : null;
      } : undefined);
    if ('svg' in picture) return picture.svg;
    const blob = picture.png;
    return await new Promise<string | null>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
