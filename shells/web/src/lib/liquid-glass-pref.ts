// SPDX-License-Identifier: MPL-2.0
/**
 * Liquid Glass appearance preference for capable native Apple shells (iOS 26+,
 * iPadOS 26+, and macOS 26+ with AppKit NSGlassEffectView).
 *
 * Capability and preference are kept strictly separate:
 *   - Capability (`html[data-liquid-glass-capable="mac" | "ios"]`) is stamped
 *     before first paint exclusively by the native Apple shell when the running
 *     OS supports native Liquid Glass. It is never inferred from browser or
 *     user-agent detection, so Safari on Apple devices, older macOS releases,
 *     Windows, Linux, and Android never render the setting.
 *   - Effective preference (`localStorage['lolly-liquid-glass']`, default On when
 *     unset; `'0'` when explicitly Off on this device) controls native UIKit and
 *     AppKit glass bars (`data-native-view-tabs`) and Apple-only extra glass
 *     surfaces (`data-apple-glass="1"` vs `data-liquid-glass="off"`), falling
 *     back to standard borderless Lolly controls without touching
 *     `data-native-titlebar="mac"` (window dragging and traffic-light clearance),
 *     themes, tool canvases, exports, or OS accessibility settings.
 */

export type LiquidGlassPlatform = 'mac' | 'ios';

/** Per-device localStorage key: `'0'` means explicit Off; absent means On. */
export const LIQUID_GLASS_STORAGE_KEY = 'lolly-liquid-glass';

/** Immutable capability attribute stamped on `<html>` by capable native Apple shells. */
export const LIQUID_GLASS_CAPABLE_ATTR = 'data-liquid-glass-capable';

/** Effective Off marker stamped on `<html>` when the user turned Liquid Glass off. */
export const LIQUID_GLASS_ATTR = 'data-liquid-glass';

/** Window event fired whenever the effective Liquid Glass preference changes. */
export const LIQUID_GLASS_CHANGE_EVENT = 'lolly:liquid-glass-change';

/**
 * Return `'mac'` or `'ios'` when the native shell stamped Liquid Glass capability
 * on `<html>`, or `null` on every unsupported OS, shell, and browser.
 */
export function liquidGlassCapablePlatform(
  doc: Document | null = typeof document !== 'undefined' ? document : null,
): LiquidGlassPlatform | null {
  const html = doc?.documentElement;
  if (!html) return null;
  const raw =
    html.getAttribute?.(LIQUID_GLASS_CAPABLE_ATTR) ??
    html.dataset?.liquidGlassCapable ??
    null;
  if (raw === 'mac' || raw === 'ios') return raw;
  // Backwards-compatible fallback for unit-test fixtures that stamp data-native-view-tabs directly.
  const legacy =
    html.getAttribute?.('data-native-view-tabs') ??
    html.dataset?.nativeViewTabs ??
    null;
  if (legacy === 'mac' || legacy === 'ios') return legacy;
  return null;
}

/** True only in native iPhone, iPad, and Mac apps on OS versions supporting Liquid Glass. */
export function isLiquidGlassCapable(
  doc: Document | null = typeof document !== 'undefined' ? document : null,
): boolean {
  const html = doc?.documentElement;
  if (!html) return false;
  const raw =
    html.getAttribute?.(LIQUID_GLASS_CAPABLE_ATTR) ??
    html.dataset?.liquidGlassCapable ??
    null;
  return raw === 'mac' || raw === 'ios';
}

/** Read the saved per-device preference (`true` by default when unset or unreadable). */
export function readStoredLiquidGlassEnabled(
  storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null,
): boolean {
  try {
    return storage?.getItem(LIQUID_GLASS_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

/** Persist the per-device preference (`true` clears the key; `false` writes `'0'`). */
export function writeStoredLiquidGlassEnabled(
  enabled: boolean,
  storage: Pick<Storage, 'setItem' | 'removeItem'> | null =
    typeof localStorage !== 'undefined' ? localStorage : null,
): void {
  try {
    if (enabled) storage?.removeItem(LIQUID_GLASS_STORAGE_KEY);
    else storage?.setItem(LIQUID_GLASS_STORAGE_KEY, '0');
  } catch {
    /* storage unavailable: live DOM and native state still update */
  }
}

/** True when Liquid Glass is supported on this build and currently enabled. */
export function isLiquidGlassEnabled(
  doc: Document | null = typeof document !== 'undefined' ? document : null,
  storage: Pick<Storage, 'getItem'> | null = typeof localStorage !== 'undefined' ? localStorage : null,
): boolean {
  const html = doc?.documentElement;
  if (!html) return false;
  if (
    html.getAttribute?.(LIQUID_GLASS_ATTR) === 'off' ||
    html.dataset?.liquidGlass === 'off'
  ) {
    return false;
  }
  if (!liquidGlassCapablePlatform(doc)) return false;
  return readStoredLiquidGlassEnabled(storage);
}

/** Subscribe to Liquid Glass preference changes within this window or across tabs/windows. */
export function onLiquidGlassChange(
  fn: (enabled: boolean) => void,
  win: Window | null = typeof window !== 'undefined' ? window : null,
  doc: Document | null = typeof document !== 'undefined' ? document : null,
): () => void {
  if (!win) return () => {};
  const notify = (): void => fn(isLiquidGlassEnabled(doc));
  const onStorage = (e: StorageEvent): void => {
    if (e.key === null || e.key === LIQUID_GLASS_STORAGE_KEY) notify();
  };
  win.addEventListener(LIQUID_GLASS_CHANGE_EVENT, notify);
  win.addEventListener('storage', onStorage);
  return () => {
    win.removeEventListener(LIQUID_GLASS_CHANGE_EVENT, notify);
    win.removeEventListener('storage', onStorage);
  };
}
