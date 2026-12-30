// SPDX-License-Identifier: MPL-2.0
/**
 * The picture viewer for a guide shown inside the app: the reader (views/docs.ts), the
 * reader window (components/docs-window.ts) and an answer in Ask (components/ask-panel.ts).
 * The viewer is lib/docs-lightbox.ts, which /info runs too; the words, the icons and the
 * way system Back closes it are the app's, and they are set here once.
 */
import { currentLang, tRaw } from '../i18n.ts';
import { enhanceDocsLightbox, lightboxIcons } from './docs-lightbox.ts';
import { icon } from './icons.ts';
import { registerOverlay } from './overlay-back.ts';

function localNumber(n: number): string {
  try { return n.toLocaleString(currentLang()); } catch { return String(n); }
}

/** Let the pictures in `root` open at full size. Returns the teardown. */
export function enhanceDocsPictures(root: HTMLElement, opts: { includePictureLists?: boolean } = {}): () => void {
  return enhanceDocsLightbox(root, {
    ...opts,
    // Raw words: each is set as an attribute or as text, never as markup.
    labels: {
      enlarge: (alt) => (alt ? tRaw('Enlarge: {alt}', { alt }) : tRaw('Enlarge picture')),
      viewer: tRaw('Picture viewer'),
      close: tRaw('Close'),
      zoomIn: tRaw('Zoom in'),
      zoomOut: tRaw('Zoom out'),
      fit: tRaw('Fit to screen'),
      previous: tRaw('Previous picture'),
      next: tRaw('Next picture'),
      position: (n, total) => tRaw('{n} of {total}', { n: localNumber(n), total: localNumber(total) }),
    },
    icons: lightboxIcons((name) => icon(name)),
    back: (dismiss) => {
      const entry = registerOverlay({
        nav: () => { entry.disown(); dismiss(); },
        pop: () => { entry.disown(); dismiss(); },
      });
      return () => entry.release();
    },
  });
}
