// SPDX-License-Identifier: MPL-2.0
/**
 * WHIP (WebRTC-HTTP Ingestion Protocol, RFC 9725) sender for direct streaming
 * to OBS Studio, MediaMTX, LiveKit or any user-supplied WHIP ingest endpoint.
 *
 * Security model:
 *   - Requires HTTPS for remote hosts; plain HTTP is permitted only for
 *     loopback (`127.0.0.1`, `localhost`, `[::1]`).
 *   - Never persists bearer tokens in documents, URLs or state snapshots.
 */

export interface WhipConfig {
  readonly endpoint: string;
  readonly token?: string;
}

export interface WhipSession {
  readonly resourceUrl: string;
  stop(): Promise<void>;
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

/** Validate a user-supplied WHIP endpoint URL (HTTPS or loopback HTTP only). */
export function validateWhipEndpoint(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const proto = url.protocol.toLowerCase();
  if (proto === 'https:') return url;
  if (proto === 'http:' && LOOPBACK_HOSTS.has(url.hostname.toLowerCase())) return url;
  return null;
}

/** Resolve a WHIP `Location` response header safely against the ingest URL. */
export function resolveWhipResourceUrl(endpoint: URL, locationHeader: string | null): URL | null {
  if (!locationHeader || !locationHeader.trim()) return null;
  try {
    const resolved = new URL(locationHeader.trim(), endpoint);
    return validateWhipEndpoint(resolved.href);
  } catch {
    return null;
  }
}

export function buildWhipHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/sdp' };
  const trimmed = token?.trim();
  if (trimmed) headers.Authorization = `Bearer ${trimmed}`;
  return headers;
}

export interface WhipDeps {
  readonly fetchFn?: typeof fetch;
  readonly createPeer?: () => RTCPeerConnection;
}

/** Publish a MediaStream to a WHIP endpoint and return a session handle. */
export async function startWhipBroadcast(
  stream: MediaStream,
  cfg: WhipConfig,
  deps: WhipDeps = {},
): Promise<WhipSession> {
  const endpoint = validateWhipEndpoint(cfg.endpoint);
  if (!endpoint) {
    throw new Error('WHIP endpoint must use HTTPS or loopback HTTP');
  }
  const fetchFn = deps.fetchFn ?? fetch;
  const pc = deps.createPeer ? deps.createPeer() : new RTCPeerConnection();
  for (const track of stream.getTracks()) {
    pc.addTrack(track, stream);
  }
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  const sdp = pc.localDescription?.sdp ?? offer.sdp ?? '';
  if (!sdp) {
    pc.close();
    throw new Error('WHIP offer SDP is empty');
  }

  const res = await fetchFn(endpoint.href, {
    method: 'POST',
    headers: buildWhipHeaders(cfg.token),
    body: sdp,
  });
  if (!res.ok) {
    pc.close();
    throw new Error(`WHIP ingest rejected offer (${res.status})`);
  }
  const answerSdp = await res.text();
  await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
  const resource = resolveWhipResourceUrl(endpoint, res.headers.get('location')) ?? endpoint;
  let stopped = false;

  return {
    resourceUrl: resource.href,
    async stop(): Promise<void> {
      if (stopped) return;
      stopped = true;
      pc.close();
      try {
        const headers: Record<string, string> = {};
        if (cfg.token?.trim()) headers.Authorization = `Bearer ${cfg.token.trim()}`;
        await fetchFn(resource.href, { method: 'DELETE', headers });
      } catch {
        /* best effort teardown */
      }
    },
  };
}
