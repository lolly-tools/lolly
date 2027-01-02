// SPDX-License-Identifier: MPL-2.0
import { currentTheme } from '../theme.ts';

export function observeGalleryTheme(theme: { dark: boolean }, patch: () => void): () => void {
  let appearance = currentTheme();
  const observer = new MutationObserver(() => {
    const next = currentTheme();
    if (appearance === next) return;
    appearance = next;
    theme.dark = next !== 'light';
    patch();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}
