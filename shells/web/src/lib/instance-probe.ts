// SPDX-License-Identifier: MPL-2.0
/**
 * Pure helpers for components/instance-sheet.ts's connect flow - split out of
 * that module (rather than defined inline) so they stay importable with no
 * DOM/CSS/mountModal dependency: instance-sheet.ts has a top-level `import
 * '../styles/parts/instance-sheet.css'` for its dialog chrome, which a plain
 * `node --test` run can't load (unknown ".css" extension under ESM) - these
 * two have no such import, so instance-sheet.test.ts can exercise them
 * directly without pulling that in.
 */
import { instanceFetch, normalizeInstanceBase } from './instance.ts';

/** Why an address was refused, for the sheet to say in the reader's language. */
export type UrlProblem = 'invalid' | 'not-https' | 'credentials';
export type UrlValidation = { ok: true; base: string } | { ok: false; message: string; reason: UrlProblem };

export type WorkspaceInviteInput =
  | { ok: true; origin: string; base: string; resumePathOrHash: string }
  | { ok: false; message: string; reason: UrlProblem };

const INVITE_PATH_SEGMENTS = ['/l/', '/join/', '/invite/', '/activate'];

function stripInviteWrapping(raw: string): string {
  const trimmed = raw.trim();
  if ((trimmed.startsWith('<') && trimmed.endsWith('>')) || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function expandDeepLink(cleaned: string): string {
  if (!/^lolly:\/\//i.test(cleaned)) return cleaned;
  try {
    const deep = new URL(cleaned);
    const nested = deep.searchParams.get('url') ?? deep.searchParams.get('invite') ?? deep.searchParams.get('instance');
    if (nested) {
      const resume = deep.searchParams.get('resume') ?? '';
      return resume && !nested.includes('#') ? `${nested.replace(/\/+$/, '')}${resume.startsWith('/') || resume.startsWith('#') ? '' : '/'}${resume}` : nested;
    }
    const originParam = deep.searchParams.get('origin');
    if (originParam) {
      const pathParam = deep.searchParams.get('path') ?? deep.hash ?? '';
      return `${originParam.replace(/\/+$/, '')}${pathParam}`;
    }
    if (deep.hostname.includes('.')) {
      return `https://${cleaned.slice('lolly://'.length)}`;
    }
  } catch { /* fall through to validation failure */ }
  return cleaned;
}

function splitBaseAndResume(parsed: URL): { base: string; resumePathOrHash: string } {
  const pathname = parsed.pathname || '/';
  for (const marker of INVITE_PATH_SEGMENTS) {
    const idx = pathname.indexOf(marker);
    if (idx >= 0) {
      const prefix = pathname.slice(0, idx);
      const tail = pathname.slice(idx) + parsed.search + parsed.hash;
      return { base: normalizeInstanceBase(`${parsed.origin}${prefix}`), resumePathOrHash: tail };
    }
  }
  const hash = parsed.hash || '';
  if (hash.startsWith('#/')) {
    return { base: normalizeInstanceBase(`${parsed.origin}${pathname}`), resumePathOrHash: hash };
  }
  if (parsed.search && pathname === '/') {
    const params = new URLSearchParams(parsed.search);
    if (params.has('team') || params.has('invite') || params.has('token')) {
      return { base: normalizeInstanceBase(parsed.origin), resumePathOrHash: `/${parsed.search}${hash}` };
    }
  }
  return { base: normalizeInstanceBase(`${parsed.origin}${pathname}`), resumePathOrHash: '' };
}

/**
 * Parse a bare domain, full workspace URL, project/session invite link, or
 * `lolly://` deep link into its normalized workspace origin, base path, and
 * optional post-sign-in resume path or route hash.
 */
export function extractWorkspaceInviteInput(raw: string): WorkspaceInviteInput {
  const unwrapped = expandDeepLink(stripInviteWrapping(raw));
  const candidate = /^[^/:\s]+\.[^/:\s]+(?::\d+)?(?:[/?#][^\s]*)?$/.test(unwrapped)
    ? `https://${unwrapped}`
    : unwrapped;
  try {
    const parsed = new URL(candidate.trim());
    if (parsed.protocol !== 'https:') {
      return { ok: false, message: 'Instance URL must be https', reason: 'not-https' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, message: 'Instance URL must not contain credentials', reason: 'credentials' };
    }
    const { base, resumePathOrHash } = splitBaseAndResume(parsed);
    return { ok: true, origin: parsed.origin, base, resumePathOrHash };
  } catch (e) {
    let reason: UrlProblem = 'invalid';
    try {
      const u = new URL(candidate.trim());
      if (u.protocol !== 'https:') reason = 'not-https';
      else if (u.username || u.password) reason = 'credentials';
    } catch { /* not an address at all */ }
    return { ok: false, message: e instanceof Error ? e.message : String(e), reason };
  }
}

/** Validate + normalize a typed instance URL for display - turns
 *  normalizeInstanceBase's throw into a result the render loop can branch on
 *  without a try/catch at every call site. The message on failure is that
 *  function's own: lib/instance.ts has no i18n dependency, so its thrown
 *  strings stay untranslated - the same treatment profile.ts already gives a
 *  thrown backup-import error (err.message passed straight through). */
export function validateInstanceUrl(input: string): UrlValidation {
  const candidate = /^[^/:\s]+\.[^/:\s]+(?::\d+)?(?:\/[^\s]*)?$/.test(input.trim()) ? `https://${input.trim()}` : input;
  try {
    return { ok: true, base: normalizeInstanceBase(candidate) };
  } catch (e) {
    // The reason is read from the address, not from the thrown English text, so the
    // sheet can say it in the reader's language (plan 320 J2).
    let reason: UrlProblem = 'invalid';
    try {
      const u = new URL(candidate.trim());
      if (u.protocol !== 'https:') reason = 'not-https';
      else if (u.username || u.password) reason = 'credentials';
    } catch { /* not an address at all */ }
    return { ok: false, message: e instanceof Error ? e.message : String(e), reason };
  }
}

export type ProbeOutcome =
  | { ok: true; toolCount: number }
  | { ok: false; reason: 'http'; status: number }
  /** The instance would not describe itself just now (too many requests, or a server
   *  fault) and its catalog said nothing more: neither a refusal nor a plain fault. */
  | { ok: false; reason: 'busy' }
  | { ok: false; reason: 'parse' }
  | { ok: false; reason: 'shape' };

/** What a deployment's OPTIONAL instance manifest (`GET /api/v1/instance`)
 *  tells a shell before anyone signs in. `found: false` is NOT an error - a
 *  plain Lolly deployment has no manifest, and the connect flow proceeds on
 *  the catalog probe alone. */
export type ManifestOutcome =
  | { found: true; name: string; accessMode?: string; providerName?: string; engineVersion?: string; packUrl?: string }
  | { found: false };

/** Shape a fetched /api/v1/instance response. Tolerant by construction: any
 *  non-200, non-JSON, or nameless body reads as "no manifest" - never as a
 *  failure - so the optional control plane can never block a connect. */
export function shapeInstanceManifest(status: number, ok: boolean, body: unknown): ManifestOutcome {
  if (!ok || status !== 200 || !body || typeof body !== 'object') return { found: false };
  const m = body as {
    name?: unknown; accessMode?: unknown; providerName?: unknown;
    engineVersion?: unknown; connect?: { packUrl?: unknown };
  };
  if (typeof m.name !== 'string' || !m.name) return { found: false };
  return {
    found: true,
    name: m.name,
    ...(typeof m.accessMode === 'string' ? { accessMode: m.accessMode } : {}),
    ...(typeof m.providerName === 'string' && m.providerName ? { providerName: m.providerName } : {}),
    ...(typeof m.engineVersion === 'string' ? { engineVersion: m.engineVersion } : {}),
    ...(typeof m.connect?.packUrl === 'string' ? { packUrl: m.connect.packUrl } : {}),
  };
}

/** Shape a fetched /catalog/tools/index.json response into a probe outcome.
 *  `body` is the already-parsed JSON (or undefined if parsing failed). Kept
 *  pure - no fetch, no i18n - so this classification and the render layer's
 *  (translated) copy for each reason stay independently testable. */
export function shapeProbeResult(status: number, ok: boolean, body: unknown): ProbeOutcome {
  if (!ok) return { ok: false, reason: 'http', status };
  if (body === undefined || body === null) return { ok: false, reason: 'parse' };
  const tools = (body as { tools?: unknown }).tools;
  if (!Array.isArray(tools)) return { ok: false, reason: 'shape' };
  return { ok: true, toolCount: tools.length };
}

/** A Work manifest is discoverable before its private catalog is readable. */
export function isAccountInstance(manifest: ManifestOutcome): boolean {
  return manifest.found && ['open', 'gated', 'per-tool'].includes(manifest.accessMode ?? '');
}

export interface ProbedInstance {
  base: string;
  toolCount: number | null;
  manifest: ManifestOutcome;
}

/** The pause before the one second try at the description, when the answer gave none. */
const DESCRIPTION_RETRY_MS = 5000;
/** The longest pause an answer's Retry-After is allowed to ask of the connect step. */
const DESCRIPTION_RETRY_MAX_MS = 8000;

/** How long a "too many requests" or "unavailable" answer asks to wait, bounded. */
function retryDelayMs(response: Response): number {
  const seconds = Number(response.headers.get('retry-after'));
  const asked = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : DESCRIPTION_RETRY_MS;
  return Math.min(DESCRIPTION_RETRY_MAX_MS, asked);
}

/**
 * Public discovery first; private content is read only after sign-in.
 *
 * A Work instance counts its description against the same small allowance as sign-in,
 * so the read can be answered 429 by an instance that is perfectly well. That answer
 * says nothing about what the instance is: it is asked once more after the pause the
 * answer names. Should the description still be missing and the catalog refuse or
 * limit the read, the outcome is `busy`. Reporting the catalog's 401 there would call
 * a sign-in gated instance broken.
 */
export async function probeConnection(
  base: string, wait: (ms: number) => Promise<void> = ms => new Promise(resolve => setTimeout(resolve, ms)),
): Promise<{ ok: true; instance: ProbedInstance } | Exclude<ProbeOutcome, { ok: true }>> {
  let manifest: ManifestOutcome = { found: false };
  let unanswered = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await instanceFetch(`${base}/api/v1/instance`);
      unanswered = response.status === 429 || response.status >= 500;
      if (unanswered && attempt === 0 && (response.status === 429 || response.status === 503)) {
        await wait(retryDelayMs(response));
        continue;
      }
      let body: unknown;
      try { body = await response.json(); } catch { /* not a manifest */ }
      manifest = shapeInstanceManifest(response.status, response.ok, body);
    } catch { /* static deployments need only the catalog */ }
    break;
  }
  if (isAccountInstance(manifest)) return { ok: true, instance: { base, toolCount: null, manifest } };
  const response = await instanceFetch(`${base}/catalog/tools/index.json`);
  let body: unknown;
  try { body = await response.json(); } catch { /* shapeProbeResult reports the refusal */ }
  const outcome = shapeProbeResult(response.status, response.ok, body);
  if (outcome.ok) return { ok: true, instance: { base, toolCount: outcome.toolCount, manifest } };
  if (unanswered && outcome.reason === 'http' && [401, 403, 429].includes(outcome.status)) return { ok: false, reason: 'busy' };
  return outcome;
}

function isWorkspaceResumeHash(hash: string): boolean {
  if (hash.startsWith('#/team/')) return true;
  if (hash.startsWith('#/p?')) {
    const query = hash.slice('#/p?'.length);
    const params = new URLSearchParams(query);
    return params.has('team') || params.has('folder');
  }
  return false;
}

function isWorkspaceResumePath(pathOrHash: string): boolean {
  if (!pathOrHash.startsWith('/') || pathOrHash.startsWith('//')) return false;
  return INVITE_PATH_SEGMENTS.some(prefix => pathOrHash.startsWith(prefix)) || pathOrHash.startsWith('/?');
}

/** Web accounts work at the workspace origin, with its own first-party cookie. */
export function workspaceAppUrl(base: string, hash: string): string {
  const cleanBase = normalizeInstanceBase(base);
  if (isWorkspaceResumePath(hash)) return `${cleanBase}${hash}`;
  if (isWorkspaceResumeHash(hash)) return `${cleanBase}/${hash}`;
  return `${cleanBase}/`;
}
