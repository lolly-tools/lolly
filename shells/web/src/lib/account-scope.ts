// SPDX-License-Identifier: MPL-2.0
/**
 * Active account and organisation scope for local session isolation.
 *
 * Kept as a tiny leaf module (like lib/org-first-experience.ts) so bridge/state.ts
 * and gallery entry views can enforce strict per-account boundaries without pulling
 * org/index.ts onto the boot path.
 */
import { getInstanceBase } from './instance.ts';

export const POST_SIGNOUT_SCOPE_KEY = 'lolly:post-signout-scope';

export interface AccountScopeIdentity {
  kind: 'local' | 'member' | 'guest';
  /** Instance origin/base, or 'local' when standalone. */
  instance: string;
  /** Organisation/workspace identifier when connected to a deployment. */
  orgId?: string;
  /** Authenticated account subject for signed-in members. */
  subject?: string;
  /** Ephemeral guest token or id when visiting via an invitation. */
  guestId?: string;
  /** Random stamp for this visit so saved sessions never carry invitation tokens. */
  guestVisit?: string;
}

const LOCAL_SCOPE: AccountScopeIdentity = { kind: 'local', instance: 'local' };

let activeScope: AccountScopeIdentity = LOCAL_SCOPE;
let signedOutInMemory = false;
const listeners = new Set<() => void>();

function norm(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function sameScope(a: AccountScopeIdentity, b: AccountScopeIdentity): boolean {
  return a.kind === b.kind
    && a.instance === b.instance
    && (a.orgId ?? '') === (b.orgId ?? '')
    && (a.subject ?? '') === (b.subject ?? '')
    && (a.guestId ?? '') === (b.guestId ?? '');
}

function isPostSignOut(): boolean {
  if (signedOutInMemory) return true;
  try {
    return globalThis.localStorage?.getItem(POST_SIGNOUT_SCOPE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Record that an authenticated account signed out on this device so legacy
 * unstamped records cannot leak into the post-sign-out local session.
 */
export function markAccountSignedOut(): void {
  signedOutInMemory = true;
  try {
    globalThis.localStorage?.setItem(POST_SIGNOUT_SCOPE_KEY, '1');
  } catch { /* storage unavailable: in-memory guard still holds */ }
}

/** Update the active account/org scope (called by org/index.ts on session transitions). */
export function setAccountScope(next: AccountScopeIdentity | null | undefined): void {
  const prev = activeScope;
  const normalized: AccountScopeIdentity = !next || next.kind === 'local'
    ? LOCAL_SCOPE
    : {
        kind: next.kind,
        instance: norm(next.instance) || norm(getInstanceBase()) || 'same-origin',
        ...(norm(next.orgId) ? { orgId: norm(next.orgId) } : {}),
        ...(norm(next.subject) ? { subject: norm(next.subject) } : {}),
        ...(norm(next.guestId) ? { guestId: norm(next.guestId) } : {}),
      };
  if (prev.kind === 'member' && normalized.kind === 'local') {
    markAccountSignedOut();
  }
  if (sameScope(prev, normalized)) return;
  if (normalized.kind === 'guest') normalized.guestVisit = crypto.randomUUID();
  activeScope = normalized;
  for (const fn of listeners) fn();
}

/** Current authorised account/org identity. */
export function currentAccountScope(): AccountScopeIdentity {
  return activeScope;
}

/** Subscribe to account/org scope changes (sign-in, sign-out, account switch). */
export function onAccountScopeChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/**
 * Deterministic scope key stamped on saved sessions so another account, org,
 * or signed-out visitor never sees a prior account's preview or Resume card.
 */
export function accountScopeKey(scope: AccountScopeIdentity = activeScope): string {
  if (scope.kind === 'local') return 'local';
  const inst = encodeURIComponent(scope.instance || 'same-origin');
  const org = encodeURIComponent(scope.orgId ?? '');
  if (scope.kind === 'guest') {
    return `guest:${inst}:${org}:${scope.guestVisit ?? 'ephemeral'}`;
  }
  return `member:${inst}:${org}:${encodeURIComponent(scope.subject || 'anonymous')}`;
}

/** Current scope key shorthand. */
export function currentAccountScopeKey(): string {
  return accountScopeKey(activeScope);
}

/**
 * Whether a saved session stamped with `entryScope` is authorised to appear in
 * Resume, gallery tiles, previews, or history for `scope`.
 *
 * Strict isolation rules:
 * - Invited guests never see prior device or member work.
 * - Signed-in members only see entries explicitly stamped for their exact
 *   instance + org + subject (never unstamped or other-account entries).
 * - Standalone/local visitors see explicitly `local`-stamped entries, and
 *   legacy unstamped entries ONLY when no authenticated member has signed out
 *   on this device (preventing pre-migration member rows from leaking after sign-out).
 */
export function isAccountScopeAuthorised(
  entryScope: string | null | undefined,
  scope: AccountScopeIdentity = activeScope,
): boolean {
  const stamped = norm(entryScope);
  if (scope.kind === 'guest') return false;
  if (scope.kind === 'member') {
    if (!scope.subject) return false;
    return stamped !== '' && stamped === accountScopeKey(scope);
  }
  if (stamped === 'local') return true;
  if (stamped === '') return !isPostSignOut();
  return false;
}

export function canAccessProjectSession(entryScope: string | null | undefined): boolean {
  return activeScope.kind === 'guest'
    ? entryScope === currentAccountScopeKey()
    : isAccountScopeAuthorised(entryScope);
}

/** Filter any list of session rows to only those authorised for the active account/org scope. */
export function filterAuthorisedSessions<T extends { accountScope?: string | null }>(
  entries: readonly T[],
  scope: AccountScopeIdentity = activeScope,
): T[] {
  return entries.filter((entry) => isAccountScopeAuthorised(entry.accountScope, scope));
}

/** Test-only reset back to standalone local scope (clears post-sign-out marker too). */
export function _resetAccountScopeForTests(): void {
  activeScope = LOCAL_SCOPE;
  signedOutInMemory = false;
  listeners.clear();
  try {
    globalThis.localStorage?.removeItem(POST_SIGNOUT_SCOPE_KEY);
  } catch { /* ignore */ }
}
