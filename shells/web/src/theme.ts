// SPDX-License-Identifier: MPL-2.0
/**
 * Theme management - light / dark / brand.
 *
 * Applied via [data-theme] on <html>. An inline script in index.html applies
 * the saved preference from localStorage before CSS loads to prevent FOUC.
 * The profile is the canonical store; localStorage is only kept in sync so
 * the FOUC script has something to read on the next cold load.
 *
 * 'brand' (2026-07-09) replaces the retired 'suse' theme: the mid-toned
 * colored chrome, constructed at runtime from the active brand's palette
 * (brand-vars.ts brandThemeCss) with the SUSE construction as its static
 * default in tokens.css. Stored 'suse' values migrate on apply.
 */

import { icon } from './lib/icons.ts';
import { syncJellyMode } from './lib/jelly.ts';
import { orgThemePolicy, USER_THEME_SET_KEY } from './lib/org-theme-policy.ts';
import { syncThemeColorMeta } from './lib/theme-color.ts';
import { runViewTransition } from './lib/view-transition.ts';

export type Theme = 'light' | 'dark' | 'brand';

export const THEMES: readonly Theme[] = ['light', 'dark', 'brand'];

export const THEME_LABELS: Record<Theme, string> = { light: 'Light', dark: 'Dark', brand: 'Brand' };

// One compact glyph per theme (Lucide house style, 16px, currentColor). Distinct
// enough to read at a glance when the toggle reduces to icon-only: sun / crescent
// moon / a painter's palette for the brand theme.
export const THEME_ICONS: Record<Theme, string> = {
  light: icon('sunburst', { size: 16 }),
  dark: icon('moon', { size: 16 }),
  brand: icon('palette', { size: 16 }),
};

/**
 * The design system's logo tokens to try, in order, under one app theme. Light
 * shows the primary form. Dark shows the reverse, then the primary. Brand shows the
 * on-brand form (`<orientation>-on-brand`, a custom logo slot a design system may
 * fill), then the reverse, then the primary, so a design system with no on-brand
 * logo, Lolly Demo among them, keeps its reverse form there.
 */
export function logoRefsForTheme(theme: string, orientation: 'horizontal' | 'vertical' = 'horizontal'): string[] {
  const ref = (treatment: string): string => `{asset.logo.${orientation}-${treatment}}`;
  if (theme === 'light') return [ref('primary')];
  if (theme === 'brand') return [ref('on-brand'), ref('primary-reverse'), ref('primary')];
  return [ref('primary-reverse'), ref('primary')];
}

/** The next theme in the cycle (wraps light → dark → brand → light). */
export function nextTheme(theme: string): Theme {
  const i = THEMES.indexOf(theme as Theme);
  return THEMES[(i + 1) % THEMES.length] ?? THEMES[0]!;
}

/** The active theme - from the applied [data-theme], falling back to storage. */
export function currentTheme(): string {
  return document.documentElement.dataset.theme || localStorage.getItem('theme') || 'light';
}

/**
 * Apply a theme, persist it to localStorage (for FOUC prevention), and
 * optionally cross-fade the viewport via the View Transitions API. Using
 * startViewTransition snapshots two GPU textures instead of forcing style and
 * transition recalculation across every node in the document or inside
 * #tool-canvas.
 */
export function applyTheme(theme: string, animate = true, persist = true): void {
  const html = document.documentElement;
  // Migrate the retired theme name wherever it's still stored (old profiles,
  // old localStorage) - the CSS block and the cycle only know 'brand' now.
  if (theme === 'suse') theme = 'brand';

  const commit = (): void => {
    html.dataset.theme = theme;
    if (persist) localStorage.setItem('theme', theme);

    // Keep the browser/PWA chrome colour in step with the theme (lib/theme-color.ts),
    // instead of pinning it to the SUSE dark-green.
    syncThemeColorMeta();

    // Keep the browser-tab favicon in step with the app theme (dark/brand wear the
    // reverse mark). Setting the href in JS follows the in-app toggle live - the
    // <link media> pair this replaced only tracked the OS scheme and needed a reload.
    const favicon = document.getElementById('favicon-svg') as HTMLLinkElement | null;
    if (favicon) favicon.href = theme === 'light' ? '/icon.svg' : '/icon-reverse.svg';

    // Keep the Jelly effects controls (lib/jelly.ts) in step: pin their light/dark
    // token defaults to the app theme rather than the OS scheme, and wake settled
    // canvases - an idle jelly control only repaints on this event, so a theme swap
    // would otherwise leave it painted in the old palette. Both are inert no-ops
    // while the jelly bundle isn't loaded (attribute + unheard event).
    syncJellyMode(theme);
    window.dispatchEvent(new CustomEvent('jelly-theme-change'));
  };

  if (animate) runViewTransition(commit);
  else commit();
}

// The values `?theme=` will honour. A Set, not an object lookup: an object answers
// true for 'constructor' and every other inherited key (see lib/design-system/
// start-route.ts). Anything else is silently ignored.
const THEME_VALUES = new Set<string>(THEMES);

/** Every address that names a TOOL: the hash form, the canonical /t/<id> path form,
 *  and Design's /design vanity path (parseRoute in main.ts returns all three as tool
 *  routes). Matched against the hash path when there is one, else the pathname. */
const TOOL_ADDRESS = /^\/?(tool\/|t\/|design$)/;

/**
 * A `?theme=` override carried on the URL, or null.
 *
 * Session-only by contract: the caller stamps [data-theme] for THIS page load and
 * NEVER persists it, so a pasted link or a screenshot run can pin the look without
 * flipping the reader's own stored preference. Read from the hash query AND
 * location.search, because the app's views arrive both ways - the same dual read
 * main.ts's peekUrlLang does for `lang`.
 *
 * NOT honoured on a tool address. Unlike `lang`, `theme` is not engine-reserved, and
 * it is a real declared INPUT id in a dozen shipping tools (quotes, snippet,
 * street-map, deck-builder, …). On a tool link `?theme=dark` already means "draw the
 * artwork dark", and it has meant that in every share link ever generated; making it
 * ALSO repaint the app chrome would silently change what those links do. So this is an
 * app-view param only, and the collision never arises.
 */
export function urlThemeOverride(): Theme | null {
  const [hashPath, hashQuery = ''] = window.location.hash.slice(1).split('?');
  const workspace = new URLSearchParams(hashQuery).get('_appearance') ?? new URLSearchParams(window.location.search).get('_appearance');
  if (workspace && THEME_VALUES.has(workspace)) return workspace as Theme;
  if (TOOL_ADDRESS.test(hashPath || window.location.pathname)) return null;
  const v = new URLSearchParams(hashQuery).get('theme')
    ?? new URLSearchParams(window.location.search).get('theme');
  return v && THEME_VALUES.has(v) ? (v as Theme) : null;
}

/** localStorage mirror of the active design system's opening mode (`lolly.ui.mode`,
 *  plan 384 M4), written by lib/ui-manner.ts and read by index.html before paint. */
export const BRAND_MODE_KEY = 'brand-mode';

/** Has the person chosen a theme on this device? A seed from the OS scheme or the
 *  design system's opening mode is not a choice and is never stored. */
export function hasStoredTheme(): boolean {
  try { return !!localStorage.getItem('theme'); } catch { return false; }
}

/**
 * The theme the app opens in: the person's stored choice, then the design
 * system's opening mode (plan 384, D8 a: a stated mode beats the OS scheme), then
 * the OS colour scheme. The mobile app follows the OS until the person chooses.
 * index.html's pre-paint script mirrors this order.
 */
export function openingTheme(): string {
  const org = orgThemePolicy();
  if (org.mode === 'locked' && org.value) return org.value;
  try {
    const stored = localStorage.getItem('theme');
    const userSet = localStorage.getItem(USER_THEME_SET_KEY) === '1';
    if (stored && (org.mode !== 'default' || userSet)) return stored;
    if (org.mode === 'default' && org.value) return org.value;
    if (!document.querySelector('meta[name="lolly-device-appearance"]')) {
      const mode = localStorage.getItem(BRAND_MODE_KEY);
      if (mode === 'light' || mode === 'dark') return mode;
    }
  } catch {
    if (org.mode === 'default' && org.value) return org.value;
  }
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Called at module boot - applies the localStorage value before the profile loads. */
export function initTheme(): void {
  // No saved preference yet: open in the design system's mode, else seed from the OS
  // colour scheme, so a dark-OS visitor doesn't get a light flash. (A full "System"
  // theme option is out of scope - this only sets the initial value.) A seed is not
  // stored: only the person's own choice is, so a design system's opening mode can
  // still lead a later visit. The inline FOUC script in index.html mirrors this.
  applyTheme(openingTheme(), false, hasStoredTheme());
}
