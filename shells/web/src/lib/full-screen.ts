// SPDX-License-Identifier: MPL-2.0
/**
 * Full screen, with one exception: the iPhone and iPad app. WebKit announces an element's
 * full screen with the page's address ("tauri://localhost is in full screen"), which means
 * nothing to the person looking at a visualiser. No API changes or hides that text, so in
 * that app a surface fills the window itself and `holdAppFullScreen` clears what the
 * system draws over the page.
 *
 * Every caller already has a layout that fills the window, for browsers that refuse
 * requestFullscreen (iPhone Safari).
 */
import { isTauriMobileShell } from './native-shell.ts';

/** True in the iPhone and iPad app. A mobile build is iOS or Android. */
function isIosApp(): boolean {
  return isTauriMobileShell() && !/Android/.test(navigator.userAgent);
}

/** Give `el` the whole screen through the system. Rejects where the surface has to fill the window itself. */
export async function requestSystemFullScreen(el: HTMLElement): Promise<void> {
  if (isIosApp() || typeof el.requestFullscreen !== 'function') throw new Error('No system full screen here');
  await el.requestFullscreen();
}

/** On `<html>` while a surface fills the iOS app; lib/native-view-tabs.ts then draws no native bars. */
export const APP_FULL_SCREEN_ATTR = 'data-app-full-screen';
let holds = 0;

function sync(): void {
  const on = holds > 0;
  document.documentElement.toggleAttribute(APP_FULL_SCREEN_ATTR, on);
  const app = window as { __TAURI_INTERNALS__?: { invoke?: (cmd: string, args?: unknown) => Promise<unknown> } };
  // An app older than this page has no such command; the clock then stays, and nothing else changes.
  void app.__TAURI_INTERNALS__?.invoke?.('mobile_set_full_screen', { on })?.catch(() => {});
}

/**
 * Clear the clock, the home indicator and the app's native bars while a surface fills the
 * window. Returns the release, which is safe to call twice. Does nothing outside the iOS app.
 */
export function holdAppFullScreen(): () => void {
  if (!isIosApp()) return () => {};
  let held = true;
  if (++holds === 1) sync();
  return () => {
    if (!held) return;
    held = false;
    if (--holds === 0) sync();
  };
}
