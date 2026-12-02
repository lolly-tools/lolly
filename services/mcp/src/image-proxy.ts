// SPDX-License-Identifier: MPL-2.0
/** Public image fetching with rate, byte, and delivery limits. */

import { assertPublicHttpShape, fetchPublicBytes, PublicHttpError, PUBLIC_IMAGE_TYPES } from '@lolly-tools/node-shell/public-http';
import { MemoryRateLimiter, RateLimitUnavailableError, type RateLimiter } from './rate-limit.ts';
import { budgetRefusal, type UsageBudget } from './usage-budget.ts';
import { createHash } from 'node:crypto';
import { deliveryHeaders } from './delivery-http.ts';
import { tag, renderTags } from '../../../packages/core/src/delivery-v1.ts';
import { hostedMaxImageBytes, isHostedServer } from './hosted.ts';

export interface ImageProxyResponse {
  status: number;
  headers: Record<string, string>;
  body?: Uint8Array | string;
}

// Matched as a path SUFFIX so it works whether the platform hands us
// `/api/fetch-image` or the rewritten `/api/mcp/fetch-image`.
const PATH_RE = /\/fetch-(?:image|file)$/;

/** Recognise an image-proxy path. The gateway routes GET/HEAD here when true. */
export function matchImageProxyPath(path: string): boolean {
  return PATH_RE.test(path);
}

const MAX_URL_LEN = 2048;
// A local server fetches images up to 25 MiB. A hosted one stops at
// `LOLLY_MCP_MAX_IMAGE_BYTES` (4 MiB unless set, hosted.ts), so a public endpoint's
// memory and daily transfer budget are not spent on one large picture.
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const FILE_TYPES = new Set([...PUBLIC_IMAGE_TYPES,
  'application/pdf', 'application/postscript', 'application/zip', 'application/octet-stream',
  'application/json', 'text/plain', 'text/csv', 'text/tab-separated-values',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska',
  'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/flac', 'audio/aac', 'audio/webm',
  'font/ttf', 'font/otf', 'font/woff', 'font/woff2',
]);
// One deadline covers the whole request (every redirect hop plus the body read),
// so a chain of slow hops cannot hold a request open past that deadline.
const OVERALL_TIMEOUT_MS = 20_000;

const RL_WINDOW_MS = 60_000;
const DEFAULT_RPM = 60;
const DEFAULT_GLOBAL_RPM = 600;
const localRateLimiter = new MemoryRateLimiter();

const NO_STORE: Record<string, string> = {
  'content-type': 'application/json; charset=utf-8',
  ...deliveryHeaders('person-private', { tokenBearing: true }),
  'x-robots-tag': 'noindex',
};

function errorResponse(status: number, error: string, extra: Record<string, string> = {}): ImageProxyResponse {
  return { status, headers: { ...NO_STORE, ...extra }, body: JSON.stringify({ error }) };
}

function budget(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}

export interface ImageProxyOpts {
  /** First-hop client IP (x-forwarded-for), for the best-effort rate limit. */
  ip: string;
  env?: NodeJS.ProcessEnv;
  rateLimiter?: RateLimiter;
  /** The gateway's daily usage budget. Absent means unmetered (tests, embedding). */
  budget?: UsageBudget;
  /** Injectable for tests: DNS resolver and fetch. */
  resolver?: (hostname: string) => Promise<string[]>;
  fetchImpl?: typeof fetch;
  ifNoneMatch?: string;
}

const SIGNATURE_PARAM = /^(?:x-amz-.+|signature|sig|token|expires)$/i;
/** No upstream freshness is invented, and private redirect hops remain private. */
export function upstreamImagePolicy(url: URL, headers: Headers): { private: boolean; age: number } {
  const control = headers.get('cache-control') ?? '';
  const directives = control.split(',').map(value => value.trim().toLowerCase());
  const secretUrl = [...url.searchParams.keys()].some(key => SIGNATURE_PARAM.test(key));
  const restricted = secretUrl || headers.has('set-cookie') || directives.some(value => /^(private|no-store)(?:=|$)/.test(value)) || /(?:^|,)\s*(?:\*|cookie|authorization)\s*(?:,|$)/i.test(headers.get('vary') ?? '');
  const ageFields = directives.filter(value => /^max-age\s*=/.test(value));
  const match = ageFields.length === 1 ? /^max-age\s*=\s*"?(\d+)"?$/.exec(ageFields[0]!) : null;
  const upstreamAge = Number(headers.get('age') ?? '0');
  const age = directives.some(value => /^no-cache(?:=|$)/.test(value)) || !match || !Number.isSafeInteger(Number(match[1])) || !Number.isSafeInteger(upstreamAge) || upstreamAge < 0
    ? 0 : Math.max(0, Math.min(3600, Number(match[1]) - upstreamAge));
  return { private: restricted, age };
}

/**
 * Handle `GET /api/fetch-image?url=<remote image>`. `reqUrl` is the parsed
 * request URL (the target is its `url` query param). Pure of the transport: the
 * gateway writes the returned status/headers/body (dropping the body for HEAD).
 */
export async function proxyImage(reqUrl: URL, opts: ImageProxyOpts): Promise<ImageProxyResponse> {
  const env = opts.env ?? process.env;
  const fileMode = reqUrl.pathname.endsWith('/fetch-file');
  if (env.LOLLY_DISABLE_IMAGE_PROXY === '1' || fileMode && env.LOLLY_DISABLE_FILE_PROXY === '1') return errorResponse(404, 'not_found');

  const target = reqUrl.searchParams.get('url');
  if (!target) return errorResponse(400, 'Pass ?url=<file URL>.');
  if (target.length > MAX_URL_LEN) return errorResponse(400, `URL too long (max ${MAX_URL_LEN} characters).`);
  let parsed: URL;
  try { parsed = new URL(target); }
  catch { return errorResponse(400, "That doesn't look like a URL."); }
  // Cheap shape refusals happen before any rate budget is spent.
  try { assertPublicHttpShape(parsed); }
  catch (e) { if (e instanceof PublicHttpError) return errorResponse(422, e.message); throw e; }

  // Rate-limit the outbound fetch (the expensive part): per address first, then
  // the whole route's budget, mirroring the render route.
  const limiter = opts.rateLimiter ?? localRateLimiter;
  try {
    const perIp = await limiter.consume('imgproxy', opts.ip || 'unknown', budget(env.LOLLY_IMAGE_PROXY_RPM, DEFAULT_RPM), RL_WINDOW_MS);
    if (!perIp.ok) return errorResponse(429, 'Too many image fetches from this address - slow down.', { 'retry-after': String(perIp.retryAfter) });
    const total = await limiter.consume('imgproxy-all', 'all', budget(env.LOLLY_IMAGE_PROXY_GLOBAL_RPM, DEFAULT_GLOBAL_RPM), RL_WINDOW_MS);
    if (!total.ok) return errorResponse(429, 'The image proxy is busy - try again shortly.', { 'retry-after': String(total.retryAfter) });
    const state = await opts.budget?.check();
    if (state && !state.ok) {
      const r = budgetRefusal(state);
      return { status: r.status, headers: { ...r.headers, ...NO_STORE }, body: JSON.stringify(r.json) };
    }
  } catch (e) {
    if (!(e instanceof RateLimitUnavailableError)) throw e;
    return errorResponse(503, 'Image fetching is temporarily unavailable.', { 'retry-after': '5' });
  }

  let privateResponse = fileMode;
  let cacheAge = 3600;
  const maxBytes = fileMode ? MAX_IMAGE_BYTES : isHostedServer(env) ? hostedMaxImageBytes(env) : MAX_IMAGE_BYTES;
  let bytes: Uint8Array;
  let rawType: string;
  try {
    const result = await fetchPublicBytes(parsed, {
      maxBytes, timeoutMs: OVERALL_TIMEOUT_MS, allowedTypes: fileMode ? FILE_TYPES : PUBLIC_IMAGE_TYPES,
      headers: { accept: fileMode ? '*/*' : 'image/*' },
      ...(opts.resolver ? { resolver: opts.resolver } : {}),
      ...(opts.fetchImpl ? { request: (url, options) => opts.fetchImpl!(url.toString(), {
        redirect: 'manual', signal: options.signal, headers: options.headers,
      }) } : {}),
      onResponse(url, response) {
        const policy = upstreamImagePolicy(url, response.headers);
        privateResponse ||= policy.private;
        cacheAge = Math.min(cacheAge, policy.age);
      },
    });
    bytes = result.bytes;
    rawType = result.mime;
  } catch (e) {
    await opts.budget?.record(0);
    if (e instanceof PublicHttpError) {
      if (e.code === 'refused') return errorResponse(422, e.message);
      if (e.code === 'type') return errorResponse(415, fileMode ? 'That URL does not provide a supported document or media file.' : 'That URL is not an image.');
      if (e.code === 'size') return errorResponse(413, `That ${fileMode ? 'file' : 'image'} is larger than the ${Math.round(maxBytes / 1024 / 1024)} MB limit.`);
      if (e.code === 'timeout') return errorResponse(504, e.message);
      return errorResponse(502, e.message);
    }
    const name = (e as Error)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') return errorResponse(504, 'That address took too long to answer.');
    return errorResponse(502, 'That address could not be reached.');
  }
  if (fileMode && /^(?:<!doctype\s+html|<html\b|<head\b|<body\b)/i.test(new TextDecoder().decode(bytes.subarray(0, 1024)).trimStart())) return errorResponse(415, 'That address returned a web page instead of a file.');
  const etag = `"${createHash('sha256').update(bytes).digest('hex')}"`;
  const headers = {
      'content-type': rawType,
      ...deliveryHeaders(privateResponse ? 'person-private' : 'public-bounded', { boundedAgeSec: cacheAge, tokenBearing: true }),
      etag,
      vary: 'Accept-Encoding',
      ...(!privateResponse ? { 'cache-tag': renderTags([tag('x', 'public-bounded'), tag('u', createHash('sha256').update(parsed.toString()).digest('hex').slice(0, 12))], 'comma') } : {}),
      'content-security-policy': 'sandbox',
      'x-content-type-options': 'nosniff',
      'content-disposition': fileMode ? 'attachment' : 'inline',
      'x-robots-tag': 'noindex',
  };
  const notModified = opts.ifNoneMatch?.split(',').some(value => value.trim() === '*' || value.trim().replace(/^W\//, '') === etag);
  await opts.budget?.record(notModified ? 0 : bytes.byteLength);
  return { status: notModified ? 304 : 200, headers, ...(notModified ? {} : { body: bytes }) };
}
