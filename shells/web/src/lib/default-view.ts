// SPDX-License-Identifier: MPL-2.0
/**
 * User-selectable default browse view (`Tools`, `Utilities`, `Assets`, `Projects`).
 *
 * Stored in localStorage (`lolly-default-view`, default `'tools'`). Applied once
 * on cold bare-root entry (`/` or `/#/`, with no query string or deep-link path)
 * so opening the app opens the person's chosen shelf without ever bouncing
 * explicit tab clicks (`#/tools`, `#/u`, `#/a`, `#/p`) or deep links.
 */
import { flagEnabledSync } from '../feature-flags.ts';
import { UTILITIES_FLAG_ID } from '../components/view-toggle.ts';
import { isDefaultViewLockedByOrg, orgDefaultViewPolicy } from './org-first-experience.ts';

export type DefaultView = 'tools' | 'utilities' | 'assets' | 'projects';

export const DEFAULT_VIEW_KEY = 'lolly-default-view';
export const DEFAULT_VIEWS: readonly DefaultView[] = ['tools', 'utilities', 'assets', 'projects'];

export const DEFAULT_VIEW_HASHES: Readonly<Record<DefaultView, string>> = {
  tools: '#/tools',
  utilities: '#/u',
  assets: '#/a',
  projects: '#/p',
};

const VALID_VIEWS: ReadonlySet<string> = new Set(DEFAULT_VIEWS);

/** Parse a stored or supplied value into a valid DefaultView, defaulting to `'tools'`. */
export function parseDefaultView(value: unknown): DefaultView {
  return typeof value === 'string' && VALID_VIEWS.has(value) ? (value as DefaultView) : 'tools';
}

/** The person's preferred default browse view, honouring workspace first-use defaults or locks. */
export function currentDefaultView(): DefaultView {
  const org = orgDefaultViewPolicy();
  if (org.mode === 'locked' && org.value) return org.value;
  try {
    const stored = localStorage.getItem(DEFAULT_VIEW_KEY);
    if (stored !== null && VALID_VIEWS.has(stored)) return stored as DefaultView;
  } catch { /* storage unavailable */ }
  if (org.mode === 'default' && org.value) return org.value;
  return 'tools';
}

/** Save the preferred default browse view (`'tools'` clears the key unless overriding a workspace default). */
export function setDefaultView(view: DefaultView): void {
  if (isDefaultViewLockedByOrg()) return;
  const next = parseDefaultView(view);
  const org = orgDefaultViewPolicy();
  try {
    if (next === 'tools' && org.mode !== 'default') localStorage.removeItem(DEFAULT_VIEW_KEY);
    else localStorage.setItem(DEFAULT_VIEW_KEY, next);
  } catch { /* storage blocked - keep running without failing */ }
}

export type LocationLike = Pick<Location, 'pathname' | 'search' | 'hash'>;

/** True only for a bare root address (`/` or `/#/`) with no query string or tool/view path. */
export function isBareRootLocation(loc: LocationLike | null | undefined): boolean {
  if (!loc) return false;
  const path = loc.pathname || '/';
  if (path !== '/' && path !== '/index.html') return false;
  if (loc.search) return false;
  return loc.hash === '' || loc.hash === '#' || loc.hash === '#/';
}

let initialApplied = false;

/** Reset the once-per-session cold-entry gate (for unit tests). */
export function resetDefaultViewGateForTests(): void {
  initialApplied = false;
}

/**
 * Target hash for cold bare-root entry, or null when the app should stay on the
 * current route (already applied once this session, non-bare address such as
 * `#/tools`, default is `'tools'`, or `'utilities'` while the Utilities flag is off).
 */
export function initialDefaultViewHash(loc?: LocationLike | null): string | null {
  if (initialApplied) return null;
  initialApplied = true;
  if (!isBareRootLocation(loc)) return null;
  const view = currentDefaultView();
  if (view === 'tools') return null;
  if (view === 'utilities' && !flagEnabledSync(UTILITIES_FLAG_ID)) return null;
  return DEFAULT_VIEW_HASHES[view];
}

/** Redirect once on bare-root entry if the user chose a non-Tools default view. */
export function redirectToDefaultView(): boolean {
  const loc = globalThis.location;
  const target = initialDefaultViewHash(loc);
  if (!target || !loc) return false;
  loc.replace(target);
  return true;
}
