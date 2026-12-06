// SPDX-License-Identifier: MPL-2.0
/**
 * Bluesky send target (plans/129 WP5) - the `bluesky` driver: image posts over
 * atproto with an APP PASSWORD (Settings → App passwords), no OAuth ceremony
 * and nobody's app-review queue. The credential trio (service URL, handle, app
 * password) is entered in /profile and stored like the WebDAV app password:
 * device-local, never in backups, wiped by Disconnect.
 *
 * A send is three XRPC calls: createSession (mint short-lived JWTs from the
 * app password - per send, deliberately: no JWT custody), uploadBlob (the
 * image bytes), createRecord (an app.bsky.feed.post embedding the blob). The
 * post text is the export's name; the alt text too, until a caption field
 * exists. Images only, and atproto caps an image blob at ~1 MB - checked
 * before upload so the failure is an honest sentence, not a server error.
 *
 * Web CORS: bsky.social's XRPC answers CORS (browser clients are first-class
 * in atproto); desktop rides the CORS-free Tauri client via providerFetch.
 */

import { t } from '../i18n.ts';
import { isTauriShell } from './instance-choice.ts';
import { providerFetch } from './provider-auth.ts';
import { getConnection, hasConnection, removeConnection, saveConnection } from './provider-connections.ts';
import { composeSocialPostText, type SendTarget } from './send-target.ts';

const KIND = 'bluesky';
/** atproto's image-blob ceiling (1,000,000 bytes on bsky.social). */
export const BLUESKY_IMAGE_MAX = 1_000_000;
/** Bluesky post text limit in grapheme clusters. */
export const BLUESKY_TEXT_MAX_GRAPHEMES = 300;

export interface BlueskyFacet {
  index: { byteStart: number; byteEnd: number };
  features: Array<
    | { $type: 'app.bsky.richtext.facet#link'; uri: string }
    | { $type: 'app.bsky.richtext.facet#tag'; tag: string }
  >;
}

const utf8Encoder = new TextEncoder();

/**
 * Detect HTTP(S) links and `#hashtags` in `text`, returning AT Protocol
 * rich-text facets indexed by UTF-8 byte offsets.
 */
export function detectBlueskyFacets(text: string): BlueskyFacet[] {
  if (!text) return [];
  const facets: BlueskyFacet[] = [];
  const linkSpans: Array<[number, number]> = [];
  const byteOffset = (charIdx: number): number => utf8Encoder.encode(text.slice(0, charIdx)).byteLength;

  const urlRe = /https?:\/\/[^\s<>"')\]}]+/giu;
  for (const m of text.matchAll(urlRe)) {
    const raw = m[0]!;
    const trimmed = raw.replace(/[.,;:!?]+$/u, '');
    if (!trimmed) continue;
    const start = m.index ?? 0;
    const end = start + trimmed.length;
    linkSpans.push([start, end]);
    const byteStart = byteOffset(start);
    const byteEnd = byteStart + utf8Encoder.encode(trimmed).byteLength;
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#link', uri: trimmed }],
    });
  }

  const tagRe = /(^|[\s([{"'])(#([\p{L}\p{N}_][\p{L}\p{N}_-]{0,63}))/gu;
  for (const m of text.matchAll(tagRe)) {
    const lead = m[1] ?? '';
    const fullTag = m[2]!;
    const bareTag = m[3]!;
    if (/^\d+$/u.test(bareTag)) continue;
    const start = (m.index ?? 0) + lead.length;
    const end = start + fullTag.length;
    if (linkSpans.some(([ls, le]) => start < le && end > ls)) continue;
    const byteStart = byteOffset(start);
    const byteEnd = byteStart + utf8Encoder.encode(fullTag).byteLength;
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#tag', tag: bareTag }],
    });
  }

  return facets.sort((a, b) => a.index.byteStart - b.index.byteStart);
}

export interface BlueskyConfig {
  service: string;
  identifier: string;
  appPassword: string;
}

interface Session { accessJwt: string; did: string; handle: string }

const xrpc = (service: string, method: string): string =>
  `${service.replace(/\/+$/, '')}/xrpc/${method}`;

async function createSession(cfg: BlueskyConfig, fetchFn: typeof fetch): Promise<Session> {
  const res = await fetchFn(xrpc(cfg.service, 'com.atproto.server.createSession'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: cfg.identifier, password: cfg.appPassword }),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error(t('Bluesky rejected the handle or app password'));
    throw new Error(t('Bluesky sign-in failed ({status})', { status: res.status }));
  }
  return await res.json() as Session;
}

/** The connect test: mint a session, report the handle. */
export async function testBluesky(cfg: BlueskyConfig, fetchFn: typeof fetch = providerFetch): Promise<{ ok: boolean; note: string; handle?: string }> {
  try {
    const s = await createSession(cfg, fetchFn);
    return { ok: true, note: t('Connected as @{handle}', { handle: s.handle }), handle: s.handle };
  } catch (e) {
    return { ok: false, note: String((e as Error).message) };
  }
}

export async function connectBluesky(cfg: BlueskyConfig, handle?: string): Promise<void> {
  await saveConnection({
    kind: KIND,
    account: `@${handle || cfg.identifier}`,
    persist: true,
    config: { ...cfg } as unknown as Record<string, string>,
    connectedAt: new Date().toISOString(),
  });
}

export async function disconnectBluesky(): Promise<void> {
  await removeConnection(KIND);
}

export function blueskySendTarget(): SendTarget {
  return {
    kind: KIND,
    label: t('Bluesky'),
    formats: ['png', 'jpg', 'jpeg', 'webp', 'gif'],
    available: () => hasConnection(KIND),
    hint: isTauriShell()
      ? t('Posts this image to your Bluesky feed. Your app password stays on this device - revoke it any time in Bluesky settings.')
      : t('Posts this image to your Bluesky feed. Your app password stays in this browser - revoke it any time in Bluesky settings.'),
    send: async ({ bytes, name, mime, editorial }) => {
      const conn = await getConnection(KIND);
      const cfg = conn?.config as unknown as BlueskyConfig | undefined;
      if (!cfg?.service || !cfg.identifier || !cfg.appPassword) {
        throw new Error(t('Connect Bluesky in Profile first'));
      }
      if (bytes.length > BLUESKY_IMAGE_MAX) {
        throw new Error(t('Bluesky caps images at about 1 MB - export a smaller size and try again'));
      }
      const postText = composeSocialPostText(editorial, name, BLUESKY_TEXT_MAX_GRAPHEMES);
      const facets = detectBlueskyFacets(postText);
      const altText = editorial?.altText || editorial?.title || name;
      const session = await createSession(cfg, providerFetch);
      const auth = { Authorization: `Bearer ${session.accessJwt}` };
      const up = await providerFetch(xrpc(cfg.service, 'com.atproto.repo.uploadBlob'), {
        method: 'POST',
        headers: { ...auth, 'Content-Type': mime || 'image/png' },
        body: bytes as unknown as BodyInit,
      });
      if (!up.ok) throw new Error(t('Bluesky upload failed ({status})', { status: up.status }));
      const { blob } = await up.json() as { blob: unknown };
      const post = await providerFetch(xrpc(cfg.service, 'com.atproto.repo.createRecord'), {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo: session.did,
          collection: 'app.bsky.feed.post',
          record: {
            $type: 'app.bsky.feed.post',
            text: postText,
            ...(facets.length > 0 ? { facets } : {}),
            createdAt: new Date().toISOString(),
            embed: { $type: 'app.bsky.embed.images', images: [{ image: blob, alt: altText }] },
          },
        }),
      });
      if (!post.ok) throw new Error(t('Bluesky post failed ({status})', { status: post.status }));
      const { uri } = await post.json() as { uri?: string };
      const rkey = uri?.split('/').pop();
      return {
        url: rkey ? `https://bsky.app/profile/${encodeURIComponent(session.handle)}/post/${encodeURIComponent(rkey)}` : undefined,
        label: t('Posted to Bluesky as @{handle}', { handle: session.handle }),
      };
    },
  };
}
