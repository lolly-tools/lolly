// SPDX-License-Identifier: MPL-2.0
import { nextSurfaceLook, sampleBackdropLuminance } from './logo-backdrop.ts';

const controls = '.dtb-name, .dtb-btn:not(.dtb-primary, [data-share-meter]), .stage-nav-level, .stage-nav-btn, .fullscreen-toggle-float';

/** Read the artwork under exposed glass controls after a paint or camera move.
 * Docked controls already have an opaque panel behind them. */
export function watchStageControlInk(stage: HTMLElement, canvas: HTMLElement | null): () => void {
  const doc = stage.ownerDocument;
  const win = doc.defaultView;
  if (!win || typeof doc.elementsFromPoint !== 'function') return () => {};
  let timer = 0;
  function sample(): void {
    timer = 0;
    if (!stage.isConnected) return;
    if (media.matches || !win!.getComputedStyle(stage).getPropertyValue('--stage-glass-ink').trim()) {
      for (const control of stage.querySelectorAll('[data-light-backdrop]')) control.removeAttribute('data-light-backdrop');
      return;
    }
    for (const control of stage.querySelectorAll<HTMLElement>(controls)) {
      const glass = control.closest('.design-topbar, .stage-nav, .fullscreen-toggle-float');
      if (!glass) continue;
      const rect = control.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const light = control.hasAttribute('data-light-backdrop');
      const luminance = sampleBackdropLuminance(doc, rect, glass, 'dark', [0.5]);
      if (luminance !== null) control.toggleAttribute('data-light-backdrop', nextSurfaceLook(light ? 'light' : 'dark', luminance) === 'light');
    }
  }
  function schedule(): void {
    if (!timer) timer = win!.setTimeout(sample, 80);
  }
  const observer = new win.MutationObserver(schedule);
  observer.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-ui-depth', 'data-a11y-contrast', 'data-apple-glass'] });
  // WebKit re-tests the artwork after the moving canvas drops its compositor layer.
  observer.observe(stage, { attributes: true, attributeFilter: ['data-fc-moving', 'data-design-layout'] });
  const media = win.matchMedia('(prefers-reduced-transparency: reduce)');
  media.addEventListener('change', schedule);
  stage.addEventListener('lolly:stage-view', schedule);
  canvas?.addEventListener('lolly-canvas-painted', schedule);
  win.addEventListener('resize', schedule);
  schedule();
  return () => {
    win.clearTimeout(timer);
    observer.disconnect();
    media.removeEventListener('change', schedule);
    stage.removeEventListener('lolly:stage-view', schedule);
    canvas?.removeEventListener('lolly-canvas-painted', schedule);
    win.removeEventListener('resize', schedule);
  };
}
