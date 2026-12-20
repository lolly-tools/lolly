// SPDX-License-Identifier: MPL-2.0
/**
 * View-options toggle for gallery motion previews (plan 420), kept separate
 * from `gallery-motion-player.ts` so the full player stays off the boot path.
 */
import { t } from '../i18n.ts';
import {
  isMotionPreviewsEnabled,
  setMotionPreviewsEnabled,
  subscribeMotionPreviewsEnabled,
  syncMotionPreviewsAttr,
} from '../lib/motion-preview-gate.ts';
import { escape as escapeHtml } from '../utils.ts';

/**
 * Independent kill-switch checkbox markup for the Gallery View options popover.
 * Disabling motion previews stops playback without affecting Plan 419 posters.
 */
export function galleryMotionToggleHtml(): string {
  const checked = isMotionPreviewsEnabled() ? ' checked' : '';
  return `<label class="filter-pop-check">`
    + `<input type="checkbox" class="field-check" data-gallery-motion-toggle${checked}>`
    + `<span>${escapeHtml(t('Motion previews'))}</span></label>`;
}

/** Wire the View options motion-preview checkbox inside `root`. */
export function wireGalleryMotionToggle(root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  syncMotionPreviewsAttr(doc);
  const input = root.querySelector<HTMLInputElement>('[data-gallery-motion-toggle]');
  if (!input) return () => {};
  input.checked = isMotionPreviewsEnabled(doc);
  const onChange = (): void => {
    setMotionPreviewsEnabled(input.checked, doc);
  };
  const unsubscribe = subscribeMotionPreviewsEnabled(enabled => {
    input.checked = enabled;
  });
  input.addEventListener('change', onChange);
  return () => {
    input.removeEventListener('change', onChange);
    unsubscribe();
  };
}
