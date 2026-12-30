// SPDX-License-Identifier: MPL-2.0
/**
 * Links that open outside the app, in the phone and desktop apps.
 *
 * A browser opens `target="_blank"` in a new tab. The apps' web view has no tabs: on
 * iOS it drops the request, the desktop app refuses every new window but the presentation
 * controls, and Android would load the page over the app. So in the apps a press on a web,
 * mail or phone link is handed to the system, which opens the person's own browser, mail
 * or phone app. A link to the app itself opens in place, since there is no second tab.
 *
 * In a browser this module changes nothing.
 */
import { toAppHref, toReaderHref } from './docs-nav.ts';
import { isTauriMobileShell, isTauriShell } from './native-shell.ts';

type Invoke = (cmd: string, args: Record<string, unknown>) => Promise<unknown>;

const OUTSIDE = new Set(['https:', 'http:', 'mailto:', 'tel:']);

/** The app's own page, whatever its scheme (`tauri://localhost`, `https://tauri.localhost`). */
const onThisPage = (url: URL): boolean => url.protocol === location.protocol && url.host === location.host;

function parsed(href: string): URL | null {
  try { return new URL(href, location.href); } catch { return null; }
}

/** The in-app route for an address on the app's own page, or null when it has none. */
function routeOf(url: URL): string | null {
  const path = url.pathname + url.search + url.hash;
  return toReaderHref(path) ?? toAppHref(path) ?? (url.pathname === location.pathname && url.hash.startsWith('#/') ? url.hash : null);
}

function handToSystem(url: URL): void {
  const invoke = (window as unknown as { __TAURI_INTERNALS__: { invoke: Invoke } }).__TAURI_INTERNALS__.invoke;
  void invoke(isTauriMobileShell() ? 'plugin:lolly-auth|open_page' : 'open_page', { url: url.href })
    .catch((error: unknown) => { console.warn('[links] the system did not open the link', error); });
}

/** Open `href` the way a new tab would, from a press. For code that has no link element. */
export function openInNewTab(href: string): void {
  const url = isTauriShell() ? parsed(href) : null;
  if (!url) { window.open(href, '_blank', 'noopener'); return; }
  if (onThisPage(url)) {
    const route = routeOf(url);
    if (route) location.hash = route;
  } else if (OUTSIDE.has(url.protocol)) handToSystem(url);
}

function onClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  // The path, not `target.closest`: it reaches a link inside a component's shadow tree,
  // and one in a menu that has already closed.
  const link = event.composedPath().find((node): node is HTMLAnchorElement => (node as Element).localName === 'a' && !!(node as HTMLAnchorElement).href);
  if (!link || link.hasAttribute('download') || typeof link.href !== 'string') return;
  const url = parsed(link.href);
  if (!url) return;
  if (onThisPage(url)) {
    if (link.target !== '_blank' || !routeOf(url)) return;
  } else if (!OUTSIDE.has(url.protocol)) return;
  event.preventDefault();
  openInNewTab(url.href);
}

/** Follow links for the whole page. On `window`, so a surface's own handler runs first. */
export function installWebLinks(): void {
  if (isTauriShell()) window.addEventListener('click', onClick);
}
