// SPDX-License-Identifier: MPL-2.0
import { t, tRaw } from '../i18n.ts';
import { icon } from '../lib/icons.ts';
import { THEME_ICONS } from '../theme.ts';

type Background = 'checkerboard' | 'light' | 'dark';
const KEY = 'lolly:preview-background';
const BACKGROUNDS: Background[] = ['checkerboard', 'light', 'dark'];

/** Inspect transparency and pale artwork without changing the app or recolouring the asset. */
export function createPreviewBackgroundToggle(preview: HTMLElement): HTMLButtonElement {
  let background: Background = 'checkerboard';
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'light' || stored === 'dark') background = stored;
  } catch { /* A blocked preference store leaves the control usable. */ }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cat-zoom-btn cat-preview-background';
  const paint = (): void => {
    preview.dataset.previewBackground = background;
    const label = background === 'light' ? t('Light') : background === 'dark' ? t('Dark') : t('Checkerboard');
    const next = background === 'checkerboard' ? t('Light') : background === 'light' ? t('Dark') : t('Checkerboard');
    button.setAttribute('aria-label', tRaw('Preview background: {current}. Switch to {next}', { current: label, next }));
    button.title = button.getAttribute('aria-label')!;
    button.innerHTML = background === 'checkerboard' ? icon('grid', { size: 16 }) : THEME_ICONS[background];
  };
  button.addEventListener('click', () => {
    background = BACKGROUNDS[(BACKGROUNDS.indexOf(background) + 1) % BACKGROUNDS.length]!;
    try { localStorage.setItem(KEY, background); } catch { /* The current preview still changes. */ }
    paint();
  });
  paint();
  return button;
}
