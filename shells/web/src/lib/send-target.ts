// SPDX-License-Identifier: MPL-2.0
/**
 * send-target - a generic registry for cloud DESTINATIONS an export can be
 * sent to, straight from the export panel.
 *
 * The sibling of session-source / share-sections / export-policy: a neutral
 * seam, EMPTY by default, so a plain build renders the export panel exactly as
 * before - no card, no buttons, no network capability. What fills it:
 *
 *   - Built-in providers (send-targets-builtin.ts, one boot call in main.ts),
 *     each individually DORMANT until its config exists - e.g. the Google
 *     Drive target only reports available() once a Google OAuth client id is
 *     configured (lib/google-drive.ts). Config presence IS the feature flag:
 *     no id, no button, byte-identical behaviour.
 *   - A deployment's optional control plane (src/org/) can register fixed,
 *     organisation-owned targets beside the person's own connections.
 *
 * Provider `kind` ids deliberately reuse the lolly-work provider vocabulary
 * (PROVIDER_KINDS: 'gdrive', 'dropbox', 'o365', …) so the individual OAuth
 * targets here and the control plane's federated catalog providers speak the
 * same names. The two layers stay independent: these are per-USER, browser-
 * side OAuth destinations for finished exports; the control plane's providers
 * are per-instance catalog sources.
 *
 * Multiple targets can be live at once (including a personal S3 connection and
 * several organisation-owned S3 destinations), so unlike session-source this
 * registry holds a set. `id` is the destination identity; old drivers omit it
 * and retain the original last-registration-per-kind behaviour.
 *
 * One user-facing gate sits over the whole set: a CONNECTOR_FLAGS kill switch
 * per provider kind (feature-flags.ts, all ON by default). sendTargetsFor()
 * reads it at call time, so switching Google Drive off in /profile withdraws it
 * from every "send to" surface - the export panel, the share sheet, and the
 * export-home auto-send, which all resolve through here - with no reload.
 */

import { connectorEnabled, shareLinksEnabled } from '../feature-flags.ts';

/** Rich social copy and accessibility metadata carried alongside an export. */
export interface SendEditorial {
  title?: string;
  postCopy?: string;
  altText?: string;
  ctaLabel?: string;
  utmUrl?: string;
  hashtags?: readonly string[];
  /** The maker states that AI made or changed the piece; platforms with a label show theirs. */
  aiGenerated?: boolean;
  contentWarning?: string;
}

/** Optional publish window and channel hint for scheduled or governed delivery. */
export interface SendSchedule {
  publishAt?: string;
  timezone?: string;
  embargoUntil?: string;
  channel?: string;
}

/** One finished export, as handed to a target. */
export interface SendPayload {
  bytes: Uint8Array;
  /** Filename base (no extension enforced; targets may append/strip). */
  name: string;
  /** The export format id ('emf', 'png', …), lowercase. */
  format: string;
  mime: string;
  /** What `prepare` chose, verbatim (a Penpot project + file name, …). Absent
   *  when the target has no `prepare`, or a surface skipped it. */
  choice?: Record<string, unknown>;
  /** Optional social copy, alt text, hashtags and UTM link for feed targets. */
  editorial?: SendEditorial;
  /** Optional publish schedule and timezone metadata for governed targets. */
  schedule?: SendSchedule;
}

const graphemeSegmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

/** Split a string into user-perceived grapheme clusters. */
export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  if (graphemeSegmenter) {
    return [...graphemeSegmenter.segment(text)].map((seg) => seg.segment);
  }
  return Array.from(text);
}

/** Count user-perceived grapheme clusters in `text`. */
export function countGraphemes(text: string): number {
  return splitGraphemes(text).length;
}

function truncateGraphemes(text: string, maxChars: number | undefined): string {
  if (maxChars === undefined || maxChars <= 0) return maxChars === 0 ? '' : text;
  const units = splitGraphemes(text);
  if (units.length <= maxChars) return text;
  if (maxChars <= 1) return units.slice(0, maxChars).join('');
  return `${units.slice(0, maxChars - 1).join('').trimEnd()}…`;
}

/** Normalize raw hashtag strings into deduplicated `#tag` tokens. */
export function normalizeHashtags(hashtags: readonly string[] | undefined): string[] {
  if (!hashtags?.length) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of hashtags) {
    if (typeof raw !== 'string') continue;
    for (const token of raw.split(/[\s,]+/)) {
      const bare = token.trim().replace(/^#+/, '').replace(/[^\p{L}\p{N}_-]/gu, '');
      if (!bare) continue;
      const key = bare.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(`#${bare}`);
    }
  }
  return out;
}

function copyMentionsTag(copy: string, tag: string): boolean {
  if (!copy) return false;
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[\\s([{"'])${escaped}(?![\\p{L}\\p{N}_-])`, 'iu').test(copy);
}

/**
 * Format `postCopy`, `#hashtags` (normalizing the `#` prefix), and `utmUrl`
 * into a single feed post string within `maxChars` graphemes. Falls back to
 * `fallbackName` when `editorial` carries no copy, hashtags, or URL.
 */
export function composeSocialPostText(
  editorial: SendEditorial | undefined,
  fallbackName: string,
  maxChars?: number,
): string {
  // Readers must meet the warning first where the platform has no field for one.
  const warning = editorial?.contentWarning?.trim();
  if (warning) {
    const lead = `Content warning: ${truncateGraphemes(warning, 100)}\n\n`;
    const rest = composeSocialPostText({ ...editorial, contentWarning: undefined }, fallbackName,
      maxChars === undefined ? undefined : Math.max(1, maxChars - countGraphemes(lead)));
    return truncateGraphemes(lead + rest, maxChars);
  }
  if (!editorial) return truncateGraphemes(fallbackName, maxChars);
  const copy = (editorial.postCopy ?? '').trim();
  const utmUrl = (editorial.utmUrl ?? '').trim();
  const ctaLabel = (editorial.ctaLabel ?? '').trim();
  const urlLine = utmUrl && !copy.includes(utmUrl)
    ? (ctaLabel && !copy.includes(ctaLabel) ? `${ctaLabel}: ${utmUrl}` : utmUrl)
    : '';
  const tags = normalizeHashtags(editorial.hashtags).filter((tag) => !copyMentionsTag(copy, tag));

  if (!copy && !urlLine && tags.length === 0) {
    const fallback = (editorial.title ?? '').trim() && fallbackName ? editorial.title!.trim() : fallbackName;
    return truncateGraphemes(fallback, maxChars);
  }

  let keptTags = [...tags];
  const assemble = (body: string, tagList: readonly string[]): string => {
    const tail = [urlLine, tagList.join(' ')].filter(Boolean).join('\n');
    if (body && tail) return `${body}\n\n${tail}`;
    return body || tail;
  };

  let full = assemble(copy, keptTags);
  if (maxChars === undefined || countGraphemes(full) <= maxChars) return full;

  while (keptTags.length > 0 && countGraphemes(assemble(copy, keptTags)) > maxChars) {
    const withoutCopy = assemble('', keptTags);
    if (!copy && countGraphemes(withoutCopy) <= maxChars) return withoutCopy;
    if (copy && countGraphemes(withoutCopy) + 6 <= maxChars) break;
    keptTags = keptTags.slice(0, -1);
  }

  const tail = [urlLine, keptTags.join(' ')].filter(Boolean).join('\n');
  if (copy && tail) {
    const tailLen = countGraphemes(tail);
    const budgetForCopy = maxChars - tailLen - 2;
    if (budgetForCopy >= 4) {
      return `${truncateGraphemes(copy, budgetForCopy)}\n\n${tail}`;
    }
  }
  full = assemble(copy, keptTags);
  return truncateGraphemes(full, maxChars);
}

/** What a completed send gives the UI to show. */
export interface SendOutcome {
  receipt?: import('./creative-history-feeds.ts').DeliveryReceipt;
  /** Where the file landed, when the provider has a viewable URL. */
  url?: string;
  /** Short, already-localised link/status label ("Open in Google Drawings"). */
  label: string;
  /** Opaque provider handle for the file that was uploaded (a Drive file id, a
   *  Nextcloud path, an S3 key, ...). Only the target that issued it reads it;
   *  a surface hands it back to `share` to make a link now or later. */
  ref?: string;
}

/** Who can open a share link, from widest to narrowest. */
export type ShareAudience = 'anyone' | 'organisation' | 'people';

/** The audiences in order, widest first: the order "next narrower" follows. */
export const SHARE_AUDIENCES: readonly ShareAudience[] = ['anyone', 'organisation', 'people'];

/** What a target can do when asked for a link. A feature a provider cannot do is
 *  absent here, so the UI never offers that feature. */
export interface ShareCapabilities {
  /** Audiences the provider supports, in any order. */
  audiences: readonly ShareAudience[];
  /** A link can be protected with a password. */
  password: boolean;
  /** A link can be given an expiry date. */
  expiry: boolean;
  /** The longest expiry the provider allows, in days. */
  maxExpiryDays?: number;
  /** An expiry is required (a presigned link always expires). */
  expiryRequired?: boolean;
  /** The link can be switched off before it expires. */
  revocable: boolean;
}

export interface ShareOptions {
  audience: ShareAudience;
  /** Only when `ShareCapabilities.password`. */
  password?: string;
  /** Days from now; only when `ShareCapabilities.expiry`. */
  expiresInDays?: number;
  /** Email addresses for the `people` audience. */
  people?: readonly string[];
  /** The file name, for wording and for providers that need the name. */
  name?: string;
}

/** A link a target made. Holds no token: `revokeRef` identifies the grant to remove. */
export interface ShareLinkOutcome {
  url: string;
  /** The audience actually granted (never wider than asked). */
  audience: ShareAudience;
  /** ISO time the link stops working, when it does. */
  expiresAt?: string;
  /** Opaque handle `revoke` needs; absent when the link cannot be revoked. */
  revokeRef?: string;
  /** Already-localised notes to show beside the link (a setting the provider dropped). */
  notes?: readonly string[];
}

/** One link kept in the device-local "Links you've shared" list. No tokens. */
export interface SharedLinkRecord {
  id: string;
  kind: string;
  /** The target's registry id (its kind for personal drivers). */
  targetId: string;
  providerLabel: string;
  fileName: string;
  ref: string;
  url: string;
  audience: ShareAudience;
  expiresAt?: string;
  revokeRef?: string;
  createdAt: string;
}

/** A provider or an administrator refused one audience. The caller says so and
 *  offers the next narrower one; it never falls back by itself. */
export class ShareRefusedError extends Error {
  readonly audience: ShareAudience;
  constructor(audience: ShareAudience, message: string) {
    super(message);
    this.name = 'ShareRefusedError';
    this.audience = audience;
  }
}

/** Sharing cannot be done from here at all for this connection (the token is not
 *  allowed to). `handoffUrl` is the provider's own sharing page, when there is one. */
export class ShareUnavailableError extends Error {
  readonly handoffUrl?: string;
  constructor(message: string, handoffUrl?: string) {
    super(message);
    this.name = 'ShareUnavailableError';
    if (handoffUrl) this.handoffUrl = handoffUrl;
  }
}

export type SendSource = 'export' | 'asset';
export interface ProjectFileSendSource {
  projectId: string; fileId: string; checksum: string;
  /** Idempotency hint only; the server owns the actual delivered filename. */
  name?: string;
}

export interface SendTarget {
  /** Stable registry identity. Defaults to `kind` for existing personal
   *  drivers. Organisation targets use an instance-scoped destination id so
   *  they never replace a person's connection of the same provider kind. */
  id?: string;
  /** Provider id, aligned with lolly-work's PROVIDER_KINDS ('gdrive', …). */
  kind: string;
  /** Ownership boundary. Organisation targets are governed by instance policy,
   *  so a personal connector kill-switch never silently withdraws them. */
  scope?: 'personal' | 'organization';
  /** Short, already-localised provider name ("Google Drive"). */
  label: string;
  /** Export formats this target accepts (lowercase); absent = every format. */
  formats?: readonly string[];
  /** Surfaces that may offer this destination. Absent = both, preserving the
   *  original behaviour. Governed delivery is export-only unless it explicitly
   *  supports a shared-project selector; other assets stay outside that route. */
  sources?: readonly SendSource[];
  /** Ask the export surface for a Lolly Content Credential on the exact bytes
   *  it sends. Used by governed delivery's server-side provenance gate. */
  requiresCredential?: boolean;
  /** Organisation asset sends accept only an immutable shared-project selector. */
  sendProjectFile?(source: ProjectFileSendSource): Promise<SendOutcome>;
  /** Cheap render-time gate: is this target usable on this build/shell right
   *  now (config present, platform capable)? Never triggers auth or network. */
  available(): boolean;
  /** Already-localised button label for one format; absent = `Send to <label>`. */
  actionLabel?(format: string): string;
  /** Already-localised one-liner about scope/privacy, shown as the card's title
   *  tooltip ("Lolly can only see files it created …"). */
  hint?: string;
  /** Ask the user where this is going, BEFORE anything renders - every send
   *  surface awaits it first, so the destination question comes while the
   *  export is still a choice rather than after a wait the user did not ask
   *  for. Resolves the chosen values (handed back as `SendPayload.choice`), or
   *  null when the user cancelled: the surface then shows nothing and sends
   *  nothing. `ctx.anchor` is the element the send was started from, for a
   *  target that wants to anchor its picker. Targets without a `prepare`
   *  behave exactly as before. */
  prepare?(
    payload: Omit<SendPayload, 'bytes'> & { bytes?: Uint8Array },
    ctx?: { anchor?: HTMLElement | null },
  ): Promise<Record<string, unknown> | null>;
  /** Perform the send. May run an interactive OAuth popup. Rejects with a
   *  user-presentable message on failure (including a cancelled sign-in). */
  send(payload: SendPayload): Promise<SendOutcome>;
  /** Share links (optional; a target without these behaves exactly as before).
   *  What this target can do when asked for a link. Cheap and synchronous. */
  shareCapabilities?(): ShareCapabilities;
  /** Make a link to a file this target sent, from its `SendOutcome.ref`. Rejects
   *  with ShareRefusedError, ShareUnavailableError or a user-presentable Error. */
  share?(ref: string, options: ShareOptions): Promise<ShareLinkOutcome>;
  /** Switch a link off (the `revokeRef` it returned). */
  revoke?(link: Pick<SharedLinkRecord, 'ref' | 'revokeRef' | 'url'>): Promise<void>;
}

const targets = new Map<string, SendTarget>();

/** Stable identity used by DOM surfaces and registry operations. */
export function sendTargetId(target: SendTarget): string {
  return target.id ?? target.kind;
}

/** Register (or replace, by stable id) one destination. */
export function registerSendTarget(t: SendTarget): void {
  targets.set(sendTargetId(t), t);
}

/** Remove one destination by its stable id (or kind for legacy drivers). */
export function unregisterSendTarget(id: string): void {
  targets.delete(id);
}

/** The destinations currently offered for one export format, in registration
 *  order. Empty (the default) = the export panel shows nothing. A provider the
 *  user switched off in Feature flags is excluded here, so no caller needs its
 *  own check. */
export function sendTargetsFor(format: string, source: SendSource = 'export', projectFile?: ProjectFileSendSource): SendTarget[] {
  const f = format.toLowerCase();
  return [...targets.values()].filter(t =>
    (t.scope === 'organization' || connectorEnabled(t.kind)) &&
    t.available() &&
    (source !== 'asset' || !t.sendProjectFile || !!projectFile) &&
    (!t.sources || t.sources.includes(source)) &&
    (!t.formats || t.formats.includes(f)));
}

/** A target that can make links right now: it has `share`, its provider is on,
 *  and the person has not switched share links off for it in Feature flags. */
export function canShare(t: SendTarget): boolean {
  return !!t.share && !!t.shareCapabilities && shareLinksEnabled(t.kind);
}

/** The registered destination with this stable id, whatever its availability.
 *  Used to reach `revoke` for a link made earlier. */
export function findSendTarget(id: string): SendTarget | undefined {
  return targets.get(id);
}

/** Resolve a registered destination by id and dispatch `payload` through `send`. */
export async function sendToTarget(id: string, payload: SendPayload): Promise<SendOutcome> {
  const target = targets.get(id);
  if (!target) {
    throw new Error(`Destination "${id}" is not registered.`);
  }
  if (target.scope !== 'organization' && !connectorEnabled(target.kind)) {
    throw new Error(`${target.label} is switched off in Settings.`);
  }
  if (!target.available()) {
    throw new Error(`${target.label} is not connected right now.`);
  }
  return await target.send(payload);
}
