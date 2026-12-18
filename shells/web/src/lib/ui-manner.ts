// SPDX-License-Identifier: MPL-2.0
/**
 * Two `lolly.ui` leaves that set the app's own manner for a design system (plan 384):
 *
 *   - `lolly.ui.depth`, `lit` or `flat` (M3). Reflected as `data-ui-depth` on <html>
 *     only when the design system states one, so nothing matches for anyone else.
 *     Flat points the five drop shadows at the hairline and removes the decorative
 *     gradients (styles/tokens.css and the two sheets that paint them); focus rings
 *     and the dialog scrim stay. The attribute steps aside under High contrast, which
 *     keeps Lolly's own measured room, so the sheets need no inverted a11y selector.
 *   - `lolly.ui.mode`, `light` or `dark` (M4). The theme the app opens in when the
 *     person has chosen none: their stored choice, then this, then the OS scheme
 *     (D8 a). theme.ts's openingTheme reads the mirror this module writes.
 *
 * Both stay when "Interface follows the design system" is off, as the face and the
 * corners do: neither is the app helping itself to a colour. Both are mirrored to
 * localStorage so index.html paints them before boot, as `brand-radius` is.
 */
import { applyTheme, BRAND_MODE_KEY, currentTheme, hasStoredTheme, openingTheme, urlThemeOverride } from '../theme.ts';
import { LIQUID_GLASS_ATTR, readStoredLiquidGlassEnabled } from './liquid-glass-pref.ts';

export type UiDepth = 'lit' | 'flat';
export type UiMode = 'light' | 'dark';

/** The attribute on <html> that carries a stated depth. */
export const UI_DEPTH_ATTR = 'data-ui-depth';
/** The attribute on <html> enabling system-wide Apple Liquid Glass surfaces. */
export const APPLE_GLASS_ATTR = 'data-apple-glass';
/** localStorage mirror of the stated depth, read by index.html before paint. */
export const DEPTH_CACHE_KEY = 'brand-depth';
/** localStorage mirror of the stated opening mode (theme.ts owns the key). */
export const MODE_CACHE_KEY = BRAND_MODE_KEY;

/** A resolved `lolly.ui.depth` value, or null when it is not one of the two words. */
export function uiDepthValue(value: unknown): UiDepth | null {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return v === 'lit' || v === 'flat' ? v : null;
}

/** A resolved `lolly.ui.mode` value, or null when it is not one of the two words. */
export function uiModeValue(value: unknown): UiMode | null {
  const v = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return v === 'light' || v === 'dark' ? v : null;
}

let statedDepth: UiDepth | null = null;
let watching = false;

/** Put the stated depth on <html>, or take it off: absent when none is stated and
 *  under High contrast. */
export function syncUiDepth(): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  if (statedDepth && html.dataset.a11yContrast !== 'high') html.setAttribute(UI_DEPTH_ATTR, statedDepth);
  else html.removeAttribute(UI_DEPTH_ATTR);
}

/** Follow the High contrast preference as it is switched, so the depth steps aside
 *  and comes back without a repaint of the chrome. */
function watchContrast(): void {
  if (watching || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  watching = true;
  new MutationObserver(syncUiDepth).observe(document.documentElement, { attributes: true, attributeFilter: ['data-a11y-contrast'] });
}

const mirror = (key: string, value: string | null): void => {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch { /* storage unavailable: the live attribute is already right */ }
};

/** Apply the design system's stated depth (null: none stated). */
export function applyUiDepth(depth: UiDepth | null): void {
  statedDepth = depth;
  mirror(DEPTH_CACHE_KEY, depth);
  syncUiDepth();
  if (depth) watchContrast();
}

/**
 * Apply the design system's opening mode (null: none stated). The mirror is written
 * either way; the theme moves now only when the person has chosen none and the
 * address names none, so a first visit can show one frame of the OS scheme first.
 */
export function applyUiMode(mode: UiMode | null): void {
  mirror(MODE_CACHE_KEY, mode);
  if (typeof document === 'undefined' || hasStoredTheme() || urlThemeOverride()) return;
  const open = openingTheme();
  if (open !== currentTheme()) applyTheme(open, false, false);
}

/** True when Apple Liquid Glass styling is active (never turned on by Mac titlebar alone or when set to Off). */
export function isAppleGlassPlatform(
  doc: Document | null = typeof document !== 'undefined' ? document : null,
  nav: { platform?: string; userAgent?: string; maxTouchPoints?: number } | null =
    typeof navigator !== 'undefined' ? navigator : null,
): boolean {
  const html = doc?.documentElement;
  if (
    html?.getAttribute?.(LIQUID_GLASS_ATTR) === 'off' ||
    html?.dataset?.liquidGlass === 'off'
  ) {
    return false;
  }
  const capable =
    html?.getAttribute?.('data-liquid-glass-capable') ??
    html?.dataset?.liquidGlassCapable ??
    null;
  if (capable === 'mac' || capable === 'ios') {
    return readStoredLiquidGlassEnabled();
  }
  // On macOS desktop builds, data-native-titlebar="mac" handles window dragging and
  // traffic-light clearance even on older macOS releases without NSGlassEffectView;
  // it must never enable glass styling on its own.
  if (html?.dataset?.nativeTitlebar === 'mac') {
    return html?.dataset?.nativeViewTabs === 'mac' && readStoredLiquidGlassEnabled();
  }
  if (
    html?.dataset?.nativeViewTabs === 'mac' ||
    html?.dataset?.nativeViewTabs === 'ios'
  ) {
    return readStoredLiquidGlassEnabled();
  }
  const plat = nav?.platform ?? '';
  const ua = nav?.userAgent ?? '';
  if (/Mac|iPhone|iPad|iPod/i.test(plat)) return true;
  if (/Macintosh|Mac OS X|iPhone|iPad|iPod/i.test(ua)) return true;
  return false;
}

/** Stamp `data-apple-glass="1"` on <html> when running on an Apple device. */
export function syncAppleGlass(
  doc: Document | null = typeof document !== 'undefined' ? document : null,
  nav: { platform?: string; userAgent?: string; maxTouchPoints?: number } | null =
    typeof navigator !== 'undefined' ? navigator : null,
): boolean {
  if (!doc?.documentElement) return false;
  const on = isAppleGlassPlatform(doc, nav);
  if (on) doc.documentElement.setAttribute(APPLE_GLASS_ATTR, '1');
  else doc.documentElement.removeAttribute(APPLE_GLASS_ATTR);
  return on;
}

syncAppleGlass();
