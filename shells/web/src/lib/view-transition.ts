// SPDX-License-Identifier: MPL-2.0
/**
 * Shared View Transitions wrapper for chrome state changes (theme flips,
 * intra-overlay folder navigation, room switches). Falls back to running the
 * DOM update synchronously when the browser has no startViewTransition API,
 * when Reduced Motion is active (OS or app preference), or when Performance UI
 * is enabled.
 */
import { prefersReducedMotion } from './a11y-prefs.ts';

type ViewTransitionDoc = Document & {
  startViewTransition?: (updateCallback: () => void) => unknown;
};

export function runViewTransition(mutate: () => void): void {
  if (
    typeof document === 'undefined' ||
    prefersReducedMotion() ||
    document.documentElement.hasAttribute('data-perf-ui') ||
    typeof (document as ViewTransitionDoc).startViewTransition !== 'function'
  ) {
    mutate();
    return;
  }
  (document as ViewTransitionDoc).startViewTransition(mutate);
}
