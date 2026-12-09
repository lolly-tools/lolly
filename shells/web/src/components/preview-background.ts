// SPDX-License-Identifier: MPL-2.0
import { t, tRaw } from '../i18n.ts';
import { icon } from '../lib/icons.ts';
import { THEME_ICONS } from '../theme.ts';

type Background = 'checkerboard' | 'light' | 'dark';
const KEY = 'lolly:preview-background';
const BACKGROUNDS: Background[] = ['checkerboard', 'light', 'dark'];

/** Inspect transparency and pale artwork without changing the app or recolouring the asset. */
export function createPreviewBackgroundToggle(preview: HTMLElement, options: { checkerboard?: boolean } = {}): HTMLButtonElement {
  const backgrounds: Background[] = options.checkerboard === false ? BACKGROUNDS.filter(value => value !== 'checkerboard') : BACKGROUNDS;
  let background: Background = backgrounds[0]!;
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
    const nextBackground = backgrounds[(backgrounds.indexOf(background) + 1) % backgrounds.length]!;
    const next = nextBackground === 'light' ? t('Light') : nextBackground === 'dark' ? t('Dark') : t('Checkerboard');
    button.setAttribute('aria-label', tRaw('Preview background: {current}. Switch to {next}', { current: label, next }));
    button.title = button.getAttribute('aria-label')!;
    button.innerHTML = background === 'checkerboard' ? icon('layers', { size: 16 }) : THEME_ICONS[background];
  };
  button.addEventListener('click', () => {
    background = backgrounds[(backgrounds.indexOf(background) + 1) % backgrounds.length]!;
    try { localStorage.setItem(KEY, background); } catch { /* The current preview still changes. */ }
    paint();
  });
  paint();
  return button;
}
