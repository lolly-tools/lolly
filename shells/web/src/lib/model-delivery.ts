// SPDX-License-Identifier: MPL-2.0
/** Decoded-byte verification and strong-validator range resume for model files. */
export interface ModelFileIdentity { url: string; size: number; sha256: string; immutableUrl?: string; directorySha256?: string }
export interface ModelDownloadProgress { loaded: number; total: number | null }
export const MODEL_PARTIAL_CACHE = 'lolly-model-downloads';
export async function verifyModelBytes(bytes: ArrayBuffer, file: Pick<ModelFileIdentity, 'size' | 'sha256'>): Promise<boolean> {
  if (bytes.byteLength !== file.size || !/^[a-f0-9]{64}$/.test(file.sha256)) return false;
  if (!globalThis.crypto?.subtle) throw new Error('Model integrity needs WebCrypto.');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('') === file.sha256;
}
const strongTag = (tag: string | null): tag is string => !!tag && /^"[^"\r\n]+"$/.test(tag);
export async function modelPartialCache(): Promise<Cache | undefined> {
  try { return typeof caches === 'undefined' ? undefined : await caches.open(MODEL_PARTIAL_CACHE); } catch { return undefined; }
}
/** Complete bytes are published only after their size and full sha256 match.
 * Interrupted identity transfers retain a prefix only with a strong ETag. */
/** The server answered and does not have the file: 404, 410, or an HTML page
 *  (an app's fallback) in place of a file that is not HTML. */
export const notOnServer = (response: Response, url = ''): boolean =>
  response.status === 404 || response.status === 410
  || (response.ok && (response.headers.get('content-type') ?? '').includes('text/html') && !url.endsWith('.html'));

export async function downloadVerifiedModel(file: ModelFileIdentity, fetchUrl: string, opts: {
  signal?: AbortSignal; onProgress?: (p: ModelDownloadProgress) => void; partialCache?: Cache;
  fetcher?: typeof fetch;
} = {}): Promise<{ bytes: ArrayBuffer; headers: Headers }> {
  const { signal, onProgress, partialCache } = opts;
  const fetcher = opts.fetcher ?? fetch;
  if (!Number.isSafeInteger(file.size) || file.size <= 0 || !/^[a-f0-9]{64}$/.test(file.sha256)) throw new Error('Invalid model integrity metadata.');
  const partialKey = fetchUrl;
  let prefix = new Uint8Array(0), tag: string | undefined;
  const held = await partialCache?.match(partialKey).catch(() => undefined);
  if (held && held.headers.get('x-lolly-model-sha256') === file.sha256 && strongTag(held.headers.get('etag'))) {
    const saved = await held.arrayBuffer().catch(() => null);
    const body = saved ? new Uint8Array(saved) : undefined;
    if (body && body.length > 0 && body.length < file.size) { prefix = body; tag = held.headers.get('etag')!; }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    signal?.throwIfAborted();
    const headers: Record<string, string> = {};
    const resuming = prefix.length > 0 && !!tag;
    if (resuming) { headers.range = `bytes=${prefix.length}-`; headers['if-range'] = tag!; }
    let response: Response;
    try {
      response = await fetcher(fetchUrl, { headers, signal, cache: 'no-cache' });
    } catch (error) {
      // Cross-origin hosts that reject OPTIONS preflight for If-Range/Range (e.g. HTTP 405)
      // fail the resumed fetch outright; fall back once to a simple GET from byte 0.
      // Keep the saved partial until the fallback responds so a genuine offline failure
      // does not discard resumable bytes.
      if (resuming && attempt === 0 && !signal?.aborted) { prefix = new Uint8Array(0); tag = undefined; continue; }
      throw error;
    }
    if (resuming && attempt === 0 && (response.status === 416 || response.status === 400 || response.status === 405 || response.status === 501)) {
      prefix = new Uint8Array(0); tag = undefined; await partialCache?.delete(partialKey).catch(() => {}); continue;
    }
    if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) {
      // `missing`: the server answered and does not have the file (404, 410, or
      // its app page in place of the file), as opposed to a failure on the way.
      throw Object.assign(new Error(`Model download failed (${response.status}).`), { missing: notOnServer(response) });
    }
    if (response.status === 206) {
      const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
      if (!prefix.length || !range || Number(range[1]) !== prefix.length || Number(range[3]) !== file.size || Number(range[2]) !== file.size - 1 || response.headers.get('etag') !== tag || response.headers.has('content-encoding')) {
        await partialCache?.delete(partialKey).catch(() => {}); throw new Error('Invalid model range response.');
      }
    } else { prefix = new Uint8Array(0); tag = undefined; }
    let loaded = prefix.length;
    const entityTag = response.headers.get('etag');
    const resumable = strongTag(entityTag) && !response.headers.has('content-encoding');
    // A streamed model occupies one full buffer while it is being verified.
    // Keeping every chunk and then joining them doubles the peak for large files.
    let buffer: Uint8Array<ArrayBuffer> | undefined;
    try {
      const reader = response.body?.getReader();
      let bytes: ArrayBuffer;
      if (reader) {
        buffer = new Uint8Array(file.size);
        buffer.set(prefix);
        for (;;) {
          const item = await reader.read();
          if (item.done) break;
          if (loaded + item.value.length > file.size) { await reader.cancel(); throw new Error('Model exceeds its declared size.'); }
          buffer.set(item.value, loaded);
          loaded += item.value.length;
          onProgress?.({ loaded, total: file.size });
          signal?.throwIfAborted();
        }
        bytes = buffer.buffer;
      } else {
        const tail = await response.arrayBuffer();
        loaded += tail.byteLength;
        if (prefix.length && loaded === file.size) {
          buffer = new Uint8Array(file.size);
          buffer.set(prefix);
          buffer.set(new Uint8Array(tail), prefix.length);
          bytes = buffer.buffer;
        } else bytes = tail;
      }
      if (loaded === file.size && await verifyModelBytes(bytes, file)) { await partialCache?.delete(partialKey).catch(() => {}); signal?.throwIfAborted(); return { bytes, headers: response.headers }; }
      await partialCache?.delete(partialKey).catch(() => {});
      if (prefix.length && attempt === 0) { prefix = new Uint8Array(0); tag = undefined; continue; }
      throw new Error('Model integrity verification failed.');
    } catch (error) {
      if (resumable && buffer && loaded > 0 && loaded < file.size) {
        await partialCache?.put(partialKey, new Response(buffer.subarray(0, loaded), { headers: { etag: entityTag, 'x-lolly-model-sha256': file.sha256 } })).catch(() => {});
      } else await partialCache?.delete(partialKey).catch(() => {});
      throw error;
    }
  }
  throw new Error('Model resume could not be completed.');
}
