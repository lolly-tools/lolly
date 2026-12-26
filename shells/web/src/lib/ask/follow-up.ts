// SPDX-License-Identifier: MPL-2.0
/**
 * Narrow deterministic follow-up detector for Ask Lolly docs queries (plan 448).
 * Zero model calls and zero persistence: only clear short refinements attach.
 */
import { tokenize } from '../search/match.ts';

const FOLLOW_RE = /^(?:what about|how about|and about|and for|what if|for|in|on)\s+(.{2,48}?)\??$/i;

export interface DocsFollowUp {
  query: string;
  qualifier: string;
  refinedFrom: string;
}

/** Combine a short follow-up phrase with the previous docs question when unambiguous. */
export function refineDocsQuery(raw: string, last: { q: string; tokens: readonly string[] } | null): DocsFollowUp | null {
  if (!last?.tokens.length) return null;
  const trimmed = raw.trim();
  if (trimmed.length > 60) return null;
  const m = FOLLOW_RE.exec(trimmed);
  if (!m) return null;
  const qualifier = m[1]!.trim();
  const nextTokens = tokenize(qualifier);
  if (!nextTokens.length || nextTokens.length > 5) return null;
  return {
    query: `${last.q} ${qualifier}`,
    qualifier,
    refinedFrom: last.q,
  };
}
