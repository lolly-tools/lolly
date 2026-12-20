// SPDX-License-Identifier: MPL-2.0
/**
 * Shared policy gate and single-player coordinator for gallery and template
 * motion previews (plan 420).
 *
 * Keeps all preview surfaces on ONE active decoder at a time, enforces static
 * defaults under Save-Data and reduced motion, stops playback under foreground
 * render pressure (plan 421), and provides an independent kill switch that
 * leaves still poster continuity (plan 419) intact.
 */
import { directExportActive, observeExports } from '../bridge/export-progress.ts';
import { perfUiOn } from '../feature-flags.ts';
import { prefersReducedMotion } from './a11y-prefs.ts';
import { captureNeutralPinned } from './capture-neutral.ts';
import { renderBusy as jobsRenderBusy, subscribe as subscribeJobs } from './jobs.ts';
import { observeRenderBusy, renderBusy as legacyRenderBusy } from './render-busy.ts';
import { startupMotionHeld } from './startup-motion.ts';

/** Local storage key for the independent motion-preview kill switch. */
export const GALLERY_MOTION_STORAGE_KEY = 'lolly-gallery-motion-previews';

const motionEnabledListeners = new Set<(enabled: boolean) => void>();

let activeStop: (() => void) | null = null;

/**
 * Claim the shell-wide single active motion player slot.
 * Stops any previously active player across all surfaces before registering
 * the new stopper, and returns a release callback for clean teardown.
 */
export function claimActiveMotionPlayer(stop: () => void): () => void {
  if (activeStop && activeStop !== stop) {
    const previous = activeStop;
    activeStop = null;
    try { previous(); } catch { /* previous player teardown must not block the next */ }
  }
  activeStop = stop;
  return () => {
    if (activeStop === stop) activeStop = null;
  };
}

/** Stop whichever motion preview player is active anywhere in the shell. */
export function stopActiveMotionPlayer(): void {
  if (!activeStop) return;
  const previous = activeStop;
  activeStop = null;
  try { previous(); } catch { /* best-effort teardown */ }
}

/** Read whether the independent motion preview switch is enabled. */
export function isMotionPreviewsEnabled(doc?: Document): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (targetDoc?.documentElement?.dataset.motionPreviews === 'off') return false;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(GALLERY_MOTION_STORAGE_KEY) === 'off') return false;
  } catch { /* storage blocked: fall back to DOM attribute and default on */ }
  return true;
}

/** Reflect the stored kill-switch state onto <html> so CSS hides controls when off. */
export function syncMotionPreviewsAttr(doc?: Document): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  let storedOff = false;
  try {
    storedOff = typeof localStorage !== 'undefined' && localStorage.getItem(GALLERY_MOTION_STORAGE_KEY) === 'off';
  } catch { /* storage blocked */ }
  const enabled = !storedOff && targetDoc?.documentElement?.dataset.motionPreviews !== 'off';
  if (targetDoc?.documentElement) {
    if (enabled) delete targetDoc.documentElement.dataset.motionPreviews;
    else targetDoc.documentElement.dataset.motionPreviews = 'off';
  }
  return enabled;
}

/**
 * Toggle motion previews independently of Plan 419 poster continuity.
 * Disabling immediately stops any active playback and persists the preference.
 */
export function setMotionPreviewsEnabled(enabled: boolean, doc?: Document): void {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  try {
    if (typeof localStorage !== 'undefined') {
      if (enabled) localStorage.removeItem(GALLERY_MOTION_STORAGE_KEY);
      else localStorage.setItem(GALLERY_MOTION_STORAGE_KEY, 'off');
    }
  } catch { /* storage blocked: live attribute still applies */ }
  if (targetDoc?.documentElement) {
    if (enabled) delete targetDoc.documentElement.dataset.motionPreviews;
    else targetDoc.documentElement.dataset.motionPreviews = 'off';
  }
  if (!enabled) stopActiveMotionPlayer();
  for (const fn of [...motionEnabledListeners]) {
    try { fn(enabled); } catch { /* a listener cannot block others */ }
  }
}

/** Subscribe to changes of the independent motion preview toggle. */
export function subscribeMotionPreviewsEnabled(fn: (enabled: boolean) => void): () => void {
  motionEnabledListeners.add(fn);
  return () => { motionEnabledListeners.delete(fn); };
}

/** True when the browser reports Save-Data mode (static defaults apply). */
export function isSaveDataEnabled(nav?: Navigator): boolean {
  try {
    const target = (nav ?? (typeof navigator !== 'undefined' ? navigator : undefined)) as
      | (Navigator & { connection?: { saveData?: boolean } })
      | undefined;
    return target?.connection?.saveData === true;
  } catch {
    return false;
  }
}

/** True when foreground render work (plan 421 jobs or direct export) is active. */
export function isForegroundRenderBusy(): boolean {
  return jobsRenderBusy() || directExportActive() || legacyRenderBusy();
}

/** Subscribe to all foreground render pressure signals (plan 421 + legacy exports). */
export function observeForegroundRenderBusy(fn: () => void): () => void {
  const unsubJobs = subscribeJobs(() => { fn(); });
  const unsubExports = observeExports(fn);
  const unsubLegacy = observeRenderBusy(fn);
  return () => {
    unsubJobs();
    unsubExports();
    unsubLegacy();
  };
}

/** Check both app and OS reduced-motion preferences for a specific document. */
export function isReducedMotion(doc?: Document): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (targetDoc?.documentElement?.dataset.a11yMotion === 'reduce') return true;
  const viewMm = targetDoc?.defaultView?.matchMedia;
  if (typeof viewMm === 'function') {
    try {
      if (viewMm('(prefers-reduced-motion: reduce)').matches) return true;
    } catch { /* ignore unsupported media query */ }
  }
  return prefersReducedMotion();
}

/** True when the document is hidden in a background tab. */
export function isDocumentHidden(doc?: Document): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return false;
  const visibility: string = targetDoc.visibilityState;
  if (visibility === 'hidden') return true;
  if (visibility === 'prerender') return false;
  return targetDoc.hidden === true;
}

/** Whether deliberate desktop hover dwell may auto-play a muted preview sample. */
export function canAutoPlayMotion(doc?: Document, nav?: Navigator): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (!isMotionPreviewsEnabled(targetDoc)) return false;
  if (perfUiOn() || isReducedMotion(targetDoc) || isSaveDataEnabled(nav)) return false;
  if (captureNeutralPinned() || startupMotionHeld()) return false;
  if (isForegroundRenderBusy()) return false;
  if (targetDoc) {
    if (isDocumentHidden(targetDoc)) return false;
    if (targetDoc.documentElement.dataset.a11yPreviews === 'hidden') return false;
  }
  return true;
}

/** Whether explicit user-initiated playback (Play preview button) is permitted. */
export function canExplicitPlayMotion(doc?: Document): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (!isMotionPreviewsEnabled(targetDoc)) return false;
  if (isForegroundRenderBusy()) return false;
  if (targetDoc) {
    if (isDocumentHidden(targetDoc)) return false;
    if (targetDoc.documentElement.dataset.a11yPreviews === 'hidden') return false;
  }
  return true;
}

/** True on desktop-like pointers that support deliberate hover dwell. */
export function isFineHoverPointer(win?: Window | null): boolean {
  const mm = win?.matchMedia ?? (typeof matchMedia === 'function' ? matchMedia : undefined);
  if (typeof mm !== 'function') return false;
  try {
    return mm('(hover: hover) and (pointer: fine)').matches;
  } catch {
    return false;
  }
}
