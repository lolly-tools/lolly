// SPDX-License-Identifier: MPL-2.0
/**
 * actions bar: dimensions, DPI, aspect and fidelity warnings, print options.
 *
 * Every function takes the shared `ta: ActionsCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `ta.<module>.<fn>`. Extracted verbatim
 * from renderActions() by scripts/split-closure.ts.
 */
import { designSelection } from '@lolly-tools/core/design-tool-v1';
import { isNonAffineTransform, toCssPx } from '@lolly/engine';
import type { Unit } from '../../../../../engine/src/units.js';
import { announce } from '../../a11y.js';
import { t } from '../../i18n.ts';
import { displayIn } from '../../lib/unit-steps.ts';
import { bumpMetric } from '../../metrics.js';
import { convertExportDimensionFields, exportPixelSize, type ExportDimensionOpts } from '../export-dimension-fields.ts';
import { aspectWarning } from '../export-size.js';
import type { RunExportOpts } from '../tool.ts';
import { printEnabled, readFinish, spotsAsProcessChecked } from './shared.ts';
import { bindOp, type ActionsCtx } from './context.ts';

export const dimDpi = (ta: ActionsCtx): number => {
  const { el } = ta;
  const n = parseInt(
    el!.querySelector<HTMLInputElement>('[data-action="export-dpi"]')?.value ?? '',
    10
  );
  return n > 0 ? n : 300;
};
/** A stored px length as the bar shows it in the active unit - one rounding, shared by
 *  every reader, so "is this field still showing the stored size" is a string compare. */
export const dispDim = (ta: ActionsCtx, px: number): string => String(displayIn(px, ta.refresh.dimUnit()));
// Ephemeral-credential lifetime pick; null when an enrolled identity replaced
// the select (the cert window rules then) - export.js defaults absent to 30.
export const c2paDaysVal = (ta: ActionsCtx): number | null => {
  const { el } = ta;
  const n = Number(el!.querySelector<HTMLSelectElement>('[data-action="c2pa-days"]')?.value);
  return [7, 30, 90, 365].includes(n) ? n : null;
};
// Raw numeric values the user typed, in the active unit.
export function rawDims(ta: ActionsCtx): { w: number | undefined; h: number | undefined } {
  const { el } = ta;
  const w = parseFloat(
    el!.querySelector<HTMLInputElement>('[data-action="export-width"]')?.value ?? ''
  );
  const h = parseFloat(
    el!.querySelector<HTMLInputElement>('[data-action="export-height"]')?.value ?? ''
  );
  return { w: w > 0 ? w : undefined, h: h > 0 ? h : undefined };
}
// Export dimensions: values qualified with the active unit (+ DPI for physical
// units) so the engine converts per format. Vector ignores DPI; raster uses it.
export function exportDims(ta: ActionsCtx): { width?: number | string; height?: number | string; dpi?: number } {
  const { manifest } = ta;
  if (manifest.designTool && !manifest.designTool.responsive) {
    const selection = designSelection(manifest.designTool, Object.fromEntries(ta.runtime.getModel().map(i => [i.id,i.value])));
    const variant = manifest.designTool.variants.find(v => v.id === selection.variantId)!;
    return {width:variant.width,height:variant.height};
  }
  if (manifest.render.dims === false) {
    return { width: manifest.render.width, height: manifest.render.height };
  }
  const { w, h } = rawDims(ta);
  const u = ta.refresh.dimUnit();
  const q = (v: number | undefined): string | number | undefined =>
    (v ?? 0) > 0 ? (u !== 'px' ? `${v}${u}` : v) : undefined;
  const out: { width?: number | string; height?: number | string; dpi?: number } = {
    width: q(w),
    height: q(h),
  };
  if (u !== 'px') out.dpi = dimDpi(ta);
  return out;
}
// The same dimensions in pixels, for an export path that hands the size to the tool it is
// photographing - today the 3D studio, whose curve detail can follow the output size. Pass
// the dims already resolved for the export bridge, so the number handed over and the file
// written can never come from two different readings of the bar.
export function exportPixels(
  ta: ActionsCtx,
  dims: ExportDimensionOpts = exportDims(ta)
): { width: number; height: number } | undefined {
  return exportPixelSize(dims);
}
// On-screen preview is CSS px: physical units shown at their 96-DPI px size.
export function previewPx(ta: ActionsCtx): { width: number | undefined; height: number | undefined } {
  const { w, h } = rawDims(ta);
  const u = ta.refresh.dimUnit();
  const toPx = (v: number | undefined): number | undefined =>
    (v ?? 0) > 0 ? (u === 'px' ? v : toCssPx({ value: v!, unit: u as Unit })) : undefined;
  return { width: toPx(w), height: toPx(h) };
}
// Editor-only aspect-ratio guard. Evaluate the current page size (in px, so the
// unit drops out of the ratio) against the tool's declared band and show/hide the
// warning beside the dimension fields. Driven from refreshCanvasPreview, so it
// tracks both typed dimensions and a size-select change. Never touches the canvas.
export function updateAspectWarning(ta: ActionsCtx): void {
  const { aspectWarnEl, manifest } = ta;
  if (!aspectWarnEl) return;
  const { width, height } = previewPx(ta);
  const msg = aspectWarning(manifest, width as number, height as number);
  aspectWarnEl.querySelector<HTMLElement>('[data-aspect-warning-text]')!.textContent = msg ?? '';
  aspectWarnEl.hidden = !msg;
}
export function canvasUsesBackdropFilter(ta: ActionsCtx): boolean {
  const { canvasEl } = ta;
  const root = canvasEl;
  if (!root) return false;
  const els: Element[] = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const node of els) {
    // Editor-only chrome tagged [data-export-hide] is detached before any raster
    // render (detachExportHidden, bridge/export.ts), so a backdrop-filter on it is
    // never in the export and warning about it is a false alarm. Skip exactly the
    // subtree the exporter strips. Bitmap Studio's frosted HUD chips (the preset
    // badge, the Before/After pills, the hover histogram) are the reference case.
    if (node.closest('[data-export-hide]')) continue;
    const s = getComputedStyle(node) as CSSStyleDeclaration & { webkitBackdropFilter?: string };
    const bf = s.backdropFilter || s.webkitBackdropFilter || '';
    if (bf && bf !== 'none') return true;
  }
  return false;
}
export function canvasHasPerspectivePose(ta: ActionsCtx): boolean {
  const { canvasEl } = ta;
  const root = canvasEl;
  if (!root) return false;
  for (const node of [root, ...Array.from(root.querySelectorAll('*'))]) {
    // Same exemption as the backdrop scan: editor-only chrome is detached before any
    // render, so a pose on it is never in the export.
    if (node.closest('[data-export-hide]')) continue;
    if (isNonAffineTransform(getComputedStyle(node).transform)) return true;
  }
  return false;
}
export function updateFidelityWarning(ta: ActionsCtx): void {
  const { FROST_OK_FORMATS, VECTOR_FORMATS, fidelityWarnEl, formatEl, formats, initialFmt } = ta;
  if (!ta.fidelityWarningOpen || !fidelityWarnEl) return;
  const fmt = formatEl?.value || initialFmt || formats[0] || '';
  // Both guards can fire at once (a frosted panel on a tilted stage), so the row
  // carries whichever sentences apply rather than the first one that matched.
  const parts: string[] = [];
  if (fmt && !FROST_OK_FORMATS.has(fmt) && canvasUsesBackdropFilter(ta)) {
    parts.push(
      `This design uses a frosted glass effect. ${fmt.toUpperCase()} exports can’t keep the blur, so the panel exports without it.`
    );
  }
  if (fmt && VECTOR_FORMATS.has(fmt) && canvasHasPerspectivePose(ta)) {
    parts.push(
      t('Tilted layers export as images inside this {fmt}. Everything else stays vector.', {
        fmt: fmt.toUpperCase(),
      })
    );
  }
  const msg = parts.join(' ');
  fidelityWarnEl.querySelector<HTMLElement>('[data-fidelity-warning-text]')!.textContent = msg;
  fidelityWarnEl.hidden = !msg;
}
export function wireFidelityWarning(ta: ActionsCtx): void {
  ta.fidelityWarningOpen = false;
  const open = () => {
    ta.fidelityWarningOpen = true;
    ta.dims.updateFidelityWarning();
  };
  const close = () => {
    ta.fidelityWarningOpen = false;
    if (ta.fidelityWarnEl) ta.fidelityWarnEl.hidden = true;
  };
  ta.el.addEventListener('lolly:export-open', open);
  ta.el.addEventListener('lolly:export-close', close);
  // Model notifications precede the DOM update. Read the finished canvas while
  // Export is visible, so warnings are current without scanning during every edit.
  ta.canvasEl?.addEventListener('lolly-canvas-painted', ta.dims.updateFidelityWarning);
  ta.disposeFidelityWarning = () => {
    close();
    ta.el.removeEventListener('lolly:export-open', open);
    ta.el.removeEventListener('lolly:export-close', close);
    ta.canvasEl?.removeEventListener('lolly-canvas-painted', ta.dims.updateFidelityWarning);
  };
}
// Print marks & bleed export opts (pdf / pdf-cmyk / cmyk-tiff). Empty when the card is off,
// so an ordinary PDF stays trim-sized with no marks.
export function printOpts(ta: ActionsCtx): RunExportOpts {
  const { el } = ta;
  // Spot inks as process sits in the Colour profile card, not the marks card, so it
  // rides whether or not marks and bleed are on. Off writes nothing, which is what
  // keeps every existing CMYK export byte-identical.
  // The Finish card rides the same way, for the Print PDF alone. None writes nothing.
  const finish = (ta.formatEl?.value ?? ta.initialFmt) === 'pdf-cmyk' ? readFinish(el) : null;
  const spots: RunExportOpts = { ...(spotsAsProcessChecked(el) ? { spotsAsProcess: true } : {}), ...(finish ? { finish } : {}) };
  if (!printEnabled(el)) return spots;
  const mm = parseFloat(
    el!.querySelector<HTMLInputElement>('[data-action="print-bleed"]')?.value ?? ''
  );
  return {
    ...spots,
    bleed: mm > 0 ? `${mm}mm` : undefined,
    cropMarks: el!.querySelector<HTMLInputElement>('[data-action="mark-crop"]')?.checked ?? false,
    registrationMarks:
      el!.querySelector<HTMLInputElement>('[data-action="mark-reg"]')?.checked ?? false,
    bleedMarks:
      el!.querySelector<HTMLInputElement>('[data-action="mark-bleed"]')?.checked ?? false,
    colorBars: el!.querySelector<HTMLInputElement>('[data-action="mark-bars"]')?.checked ?? false,
    provenance:
      el!.querySelector<HTMLInputElement>('[data-action="mark-prov"]')?.checked ?? false,
    barRadiusPt: brandBarRadiusPt(ta),
  };
}
// The brand/theme corner radius as PDF points, for rounding colour-bar cells to
// match the brand `--radius`. Reads the live token (px or rem) off the tool canvas
// - where the runtime brand block applies it - falling back to the document root,
// and converts px→pt (72/96). 0 (or an unparseable/none value) keeps sharp cells.
export function brandBarRadiusPt(ta: ActionsCtx): number {
  const { el } = ta;
  const src =
    el?.closest('.tool-layout')?.querySelector('#tool-canvas') ?? document.documentElement;
  const raw = getComputedStyle(src).getPropertyValue('--radius').trim();
  const n = parseFloat(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const px = /rem\s*$/.test(raw) ? n * 16 : n; // rem→px (root 16px) or already px
  return px * 0.75; // px→pt
}
export function wireUnitSelect(ta: ActionsCtx): void {
  const { canvasEl, el, initUnit, invalidatePreview, manifest, onUrlSync, runtime } = ta;
  // Unit switch keeps the physical size: convert the typed values to the new
  // unit, toggle the DPI field, refresh the preview, and sync the URL.
  const unitSel = el.querySelector<HTMLSelectElement>('[data-action="export-unit"]'); ta.unitSel = unitSel;
  ta.curUnit = initUnit;
  unitSel?.addEventListener('change', () => {
    ta.sizeUserSet = true; // choosing mm/in over px IS declaring a physical size
    const to = unitSel.value;
    convertExportDimensionFields(el!, ta.curUnit, to);
    ta.curUnit = to;
    // An artboard's stored px size is the source of truth: re-read it rather than
    // converting the rounded text, so switching units back and forth never drifts.
    if (ta.video.hasArtboards()) ta.video.reflectArtboardDims();
    // Design has one document unit, not an export-only preference. Keep the saved
    // document model and its size menu in step when the export panel is the place
    // a person changes units.
    if (manifest.id === 'design') {
      void runtime.setInput('documentUnit', to);
      canvasEl?.dispatchEvent(new CustomEvent('fc-document-unit', { detail: to }));
    }
    onUrlSync?.('unit');
    onUrlSync?.('w');
    onUrlSync?.('h');
    ta.video.refreshCanvasPreview();
    invalidatePreview();
    ta.video.pulseCanvasResize();
  });
  el.querySelector<HTMLInputElement>('[data-action="export-dpi"]')?.addEventListener(
    'input',
    (e) => {
      const dpi = Math.round(Number((e.target as HTMLInputElement).value));
      if (manifest.id === 'design' && dpi >= 36 && dpi <= 2400)
        void runtime.setInput('documentDpi', dpi);
      onUrlSync?.('dpi');
      invalidatePreview();
    }
  );

  const copyBtnEl = el.querySelector<HTMLButtonElement>('[data-action="copy"]');
  copyBtnEl?.addEventListener('click', () => {
    const labelEl = copyBtnEl.querySelector<HTMLElement>('span') ?? copyBtnEl;
    const idleLabel = labelEl.textContent || t('Copy');
    // performCopy drives the camera-shutter itself (fullscreen on mobile), per
    // path: the image path GATES the off-screen resize ("shake") behind the closed
    // shutter - like exports do - while keeping the clipboard write in the user
    // gesture by handing the shutter-delayed blob promise to ClipboardItem; the
    // text/html paths play it as parallel feedback (they have no such resize).
    ta.copying.performCopy()
      .then((res) => {
        if (res?.method !== 'download') {
          bumpMetric('imagesCopied');
          labelEl.textContent = t('Copied');
          copyBtnEl.classList.add('copy-armed');
          setTimeout(() => {
            labelEl.textContent = idleLabel;
            copyBtnEl.classList.remove('copy-armed');
          }, 1600);
        }
        // Honest feedback: on browsers without image-clipboard support the bridge
        // downloads the file instead, so don't claim it was copied.
        announce(
          res?.method === 'download'
            ? t('Clipboard image not supported here - file ready to download')
            : t('Copied to clipboard')
        );
        ta.saving.exportCompleted();
      })
      .catch((err) => {
        console.error('Copy failed:', err);
        copyBtnEl.classList.remove('copy-armed');
        labelEl.textContent = idleLabel;
        const msg = t('Could not copy to clipboard');
        announce(msg, { assertive: true });
        void import('../../lib/undo-toast.ts').then(({ showUndoToast }) =>
          showUndoToast({ message: msg, actionLabel: t('Dismiss'), undo: () => {}, duration: 4000 })
        );
      });
  });
}

export function dimsOps(ta: ActionsCtx) {
  return {
    dimDpi: bindOp(ta, dimDpi),
    dispDim: bindOp(ta, dispDim),
    c2paDaysVal: bindOp(ta, c2paDaysVal),
    rawDims: bindOp(ta, rawDims),
    exportDims: bindOp(ta, exportDims),
    exportPixels: bindOp(ta, exportPixels),
    previewPx: bindOp(ta, previewPx),
    updateAspectWarning: bindOp(ta, updateAspectWarning),
    canvasUsesBackdropFilter: bindOp(ta, canvasUsesBackdropFilter),
    canvasHasPerspectivePose: bindOp(ta, canvasHasPerspectivePose),
    updateFidelityWarning: bindOp(ta, updateFidelityWarning),
    wireFidelityWarning: bindOp(ta, wireFidelityWarning),
    printOpts: bindOp(ta, printOpts),
    brandBarRadiusPt: bindOp(ta, brandBarRadiusPt),
    wireUnitSelect: bindOp(ta, wireUnitSelect),
  };
}
