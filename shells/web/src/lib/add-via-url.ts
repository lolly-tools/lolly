// SPDX-License-Identifier: MPL-2.0
/**
 * "Add from URL" - turn a pasted address into an image File, wherever the shell
 * can reach that address. Shared by the asset picker, the catalogue's upload dropzone and
 * Verify (which passes `anyType`, since a PDF or a video is as checkable as an
 * image).
 *
 * The reach differs by shell because of the web PWA's CSP (img-src/connect-src
 * 'self', vercel.json):
 *  - a `data:` URI and a SAME-ORIGIN URL fetch straight off (CSP admits both);
 *  - the Tauri shells use the bounded native transport for public HTTPS files;
 *  - a localhost dev build fetches remote origins when the server permits CORS;
 *  - the hosted web PWA cannot fetch or display an arbitrary remote image, so it
 *    routes it through the app's OWN same-origin proxy (services/mcp
 *    image-proxy.ts, /api/fetch-image), which returns the bytes from 'self'.
 *
 * This module is deliberately host-free (no `host.*`, no storeUserUpload import),
 * so it never forms an import cycle with picker.ts - the callers own persistence.
 * Lolly TOOL links are NOT handled here: they render on-device through
 * host.compose.renderUrl and need no bytes fetched, so callers branch on them
 * first. Every failure throws AddViaUrlError with a finished, user-ready message.
 */

import { t } from '../i18n.ts';

/** The same-origin proxy the deployed web shell falls back to (gateway route). */
export const IMAGE_PROXY_PATH = '/api/fetch-image';
export const FILE_PROXY_PATH = '/api/mcp/fetch-file';
export const URL_FILE_MAX_BYTES = 25 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 20_000;
const IMAGE_MIME = /^image\//i;
const IMAGE_URL_EXT = /\.(?:png|jpe?g|webp|gif|avif|svg|bmp|ico|heic|heif|jxl)(?:$|[?#])/i;

/** A user-ready failure - its message is safe to show verbatim. */
export class AddViaUrlError extends Error {
  constructor(message: string) { super(message); this.name = 'AddViaUrlError'; }
}

class ProxyUnavailableError extends AddViaUrlError {
  constructor() {
    super(t('This site cannot fetch cross-origin files directly. Download the file and open it from your device.'));
    this.name = 'ProxyUnavailableError';
  }
}

/** The window as the Tauri shells extend it: their runtime marker is a global that a
 *  browser never defines. */
type TauriWindow = Window & { __TAURI_INTERNALS__?: { invoke?: unknown } };

function hasNativeFetch(): boolean {
  return typeof window !== 'undefined' && typeof (window as TauriWindow).__TAURI_INTERNALS__?.invoke === 'function';
}

/** Tauri (no CSP) or a localhost dev build (no CSP headers) can fetch any origin
 *  directly; a deployed web PWA cannot and must use the proxy. */
function canFetchAnyOrigin(): boolean {
  try {
    if ((window as TauriWindow).__TAURI_INTERNALS__) return true;
    const h = location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '';
  } catch { return false; }
}

/** A plausible filename for the stored asset, from the URL or the mime type. */
function fileNameFor(url: string, mime: string): string {
  let base = /^data:/i.test(url) ? `pasted-${Date.now()}` : new URL(url).pathname.split('/').pop() || 'file';
  try { base = decodeURIComponent(base); } catch { /* Keep a literal malformed escape. */ }
  base = Array.from(base, c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 || c === '/' || c === '\\' ? '_' : c).join('').slice(0, 180) || 'file';
  if (/\.[a-z0-9]{2,5}$/i.test(base)) return base;
  // An image type supplies the extension; anything else keeps the bare name,
  // and Verify sniffs the bytes rather than trusting the name.
  if (!IMAGE_MIME.test(mime)) return base;
  const ext = mime === 'image/svg+xml' ? 'svg'
    : (mime.slice(6).replace('jpeg', 'jpg').replace('vnd.microsoft.icon', 'ico').replace('x-icon', 'ico') || 'png');
  return `${base}.${ext}`;
}

export interface FetchUrlOpts {
  /** Accept any content type, not only `image/*`. The file proxy also accepts documents and media. */
  anyType?: boolean;
  signal?: AbortSignal;
  maxBytes?: number;
}

/** Fetch one URL and turn an image response into a File; throw on anything else. */
async function fetchToImageFile(fetchUrl: string, srcUrl: string, opts: FetchUrlOpts = {}, viaProxy = false): Promise<File> {
  opts.signal?.throwIfAborted();
  const signal = opts.signal ? AbortSignal.any([opts.signal, AbortSignal.timeout(FETCH_TIMEOUT_MS)]) : AbortSignal.timeout(FETCH_TIMEOUT_MS);
  let res: Response;
  try {
    if (hasNativeFetch() && /^https:\/\//i.test(fetchUrl)) {
      const { nativeFileFetch } = await import('./instance.ts');
      res = await nativeFileFetch(fetchUrl, signal, { timeoutMs: FETCH_TIMEOUT_MS, maxResponseBytes: opts.maxBytes ?? URL_FILE_MAX_BYTES });
    } else {
      res = await fetch(fetchUrl, { signal, credentials: 'same-origin', referrerPolicy: 'no-referrer' });
    }
  } catch (e) {
    if (opts.signal?.aborted) throw opts.signal.reason;
    const name = (e as Error)?.name;
    throw new AddViaUrlError(name === 'TimeoutError'
      ? t('That address took too long to answer.')
      : t('That address could not be reached from this browser.'));
  }
  if (!res.ok) {
    // Upstream failures come back from the proxy as 502; a 404 from the proxy route
    // itself means this origin has no file proxy (static-only build or disabled route).
    if (viaProxy && res.status === 404) throw new ProxyUnavailableError();
    // The proxy answers a JSON {error} we can surface verbatim (SSRF refusal,
    // "not an image", rate limit, and so on); a same-origin failure may not.
    let msg = '';
    try { msg = String(((await res.clone().json()) as { error?: unknown })?.error ?? ''); } catch { /* not JSON */ }
    throw new AddViaUrlError(msg || t('That address answered with an error ({status}).', { status: String(res.status) }));
  }
  const maxBytes = opts.maxBytes ?? URL_FILE_MAX_BYTES;
  if (Number(res.headers.get('content-length')) > maxBytes) { await res.body?.cancel(); throw new AddViaUrlError(t('That file exceeds the 25 MB URL import limit.')); }
  const reader = res.body?.getReader();
  if (!reader) throw new AddViaUrlError(t('That address returned no file.'));
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    while (true) {
      opts.signal?.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new AddViaUrlError(t('That file exceeds the 25 MB URL import limit.'));
      parts.push(new Uint8Array(value));
    }
  } catch (error) { await reader.cancel().catch(() => {}); throw error; }
  if (!size) throw new AddViaUrlError(t('That address returned an empty file.'));
  const blob = new Blob(parts, { type: res.headers.get('content-type') || '' });
  const mime = (blob.type || '').toLowerCase();
  if (opts.anyType && (/^(?:text\/html|application\/xhtml\+xml)/.test(mime) || /^(?:<!doctype\s+html|<html\b|<head\b|<body\b)/i.test((await blob.slice(0, 1024).text()).trimStart()))) throw new AddViaUrlError(t('That address returned a web page instead of a file. Sign in at the source and download the file first.'));
  if (!opts.anyType && !IMAGE_MIME.test(mime)) throw new AddViaUrlError(t('That URL is not an image.'));
  return new File([blob], fileNameFor(srcUrl, mime), { type: blob.type || (opts.anyType ? '' : 'image/png') });
}

/**
 * Fetch a remote image URL (or `data:` URI) into a File, choosing the direct or
 * the proxied path for this shell. Throws AddViaUrlError with a user-ready
 * message on any failure - including the honest "this browser blocked it" case.
 */
export async function fetchImageUrlAsFile(rawUrl: string, opts: FetchUrlOpts = {}): Promise<File> {
  const url = rawUrl.trim();
  if (/^data:/i.test(url)) return fetchToImageFile(url, url, opts);   // CSP admits data:
  if (!/^https?:\/\//i.test(url)) throw new AddViaUrlError(t('Enter an image address that starts with https://'));

  let sameOrigin = false;
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) throw new Error('credentials');
    sameOrigin = parsed.origin === location.origin;
  }
  catch { throw new AddViaUrlError(t("That doesn't look like a valid web address.")); }

  if (hasNativeFetch()) return fetchToImageFile(url, url, opts);

  // Direct where it can work; the same-origin proxy otherwise. A Tauri/dev direct
  // attempt that a host's CORS refuses still falls through to the proxy.
  if (sameOrigin || canFetchAnyOrigin()) {
    try { return await fetchToImageFile(url, url, opts); }
    catch (e) { if (sameOrigin || opts.signal?.aborted || e instanceof AddViaUrlError && !/could not|couldn't|failed to fetch|network|CORS/i.test(e.message)) throw e; /* else try the proxy */ }
  }
  const encoded = encodeURIComponent(url);
  if (opts.anyType) {
    try {
      return await fetchToImageFile(`${FILE_PROXY_PATH}?url=${encoded}`, url, opts, true);
    } catch (error) {
      if (error instanceof ProxyUnavailableError && IMAGE_URL_EXT.test(url)) {
        return fetchToImageFile(`${IMAGE_PROXY_PATH}?url=${encoded}`, url, opts, true);
      }
      throw error;
    }
  }
  return fetchToImageFile(`${IMAGE_PROXY_PATH}?url=${encoded}`, url, opts, true);
}

/** True for a string worth treating as a fetchable image address (not a search). */
export function looksLikeImageUrl(raw: string): boolean {
  return /^(https?:\/\/|data:image\/)/i.test(raw.trim());
}
