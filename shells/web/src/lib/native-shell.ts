// SPDX-License-Identifier: MPL-2.0
/** Native shell detection without the first-run UI dependency. */
/** True inside any Tauri shell (desktop or mobile) - same feature-detect
 *  lib/instance.ts's own (unexported) hasTauriInternals() uses. */
export function isTauriShell(): boolean {
  return typeof window !== 'undefined'
    && typeof (window as { __TAURI_INTERNALS__?: { invoke?: unknown } }).__TAURI_INTERNALS__?.invoke === 'function';
}

/** iOS and iPadOS in a browser or native web view. An iPad can request a desktop site. */
export function isAppleMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * True inside the Tauri MOBILE shell (iOS or Android). The mobile build sets
 * VITE_LOLLY_APP_SHELL; the user-agent test covers a mobile build made before
 * that value existed. iPadOS WebKit reports a Mac user agent, so a Mac user
 * agent with multi-touch counts as mobile too.
 */
export function isTauriMobileShell(): boolean {
  if (!isTauriShell()) return false;
  const shell = import.meta.env?.VITE_LOLLY_APP_SHELL;
  if (shell) return shell === 'tauri-mobile';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return /Android/.test(ua) || isAppleMobile();
}

let iosAppStoreOverride: boolean | null = null;

/** TEST-ONLY: override {@link isIosAppStoreShell} (null restores build-env detection). */
export function _setIosAppStoreForTests(v: boolean | null): void {
  iosAppStoreOverride = v;
}

/**
 * True inside the iOS App Store build, where Apple Guideline 2.5.2 pins the app
 * strictly to its bundled, signed tool catalog.
 */
export function isIosAppStoreShell(): boolean {
  if (iosAppStoreOverride !== null) return iosAppStoreOverride;
  return import.meta.env?.VITE_LOLLY_IOS_APP_STORE === '1';
}

type AudioSessionLike = { type?: string };
let priorAudioSessionType: string | null = null;

/**
 * Ask WebKit (iOS 17+ / Safari 16.4+) for the playback audio session while music
 * plays so Web Audio is not silenced by the hardware Silent Mode switch.
 * Restores the previous session type when playback stops.
 */
export function setPlaybackAudioSession(active: boolean): boolean {
  if (typeof navigator === 'undefined') return false;
  const session = (navigator as { audioSession?: AudioSessionLike }).audioSession;
  if (!session) return false;
  try {
    if (active) {
      if (priorAudioSessionType === null) priorAudioSessionType = session.type ?? 'auto';
      session.type = 'playback';
      return true;
    }
    if (priorAudioSessionType !== null) {
      session.type = priorAudioSessionType;
      priorAudioSessionType = null;
    }
  } catch {
    return false;
  }
  return false;
}
