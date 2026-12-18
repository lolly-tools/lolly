// SPDX-License-Identifier: MPL-2.0
/**
 * The oldest Node that Lolly's terminal shells and services accept, the refusal
 * they give below that floor, and pre-parse JSON nesting defense-in-depth.
 *
 * Security floor per release line:
 *   - Node 26.15.1+: fixes CVE-2026-143945 (V8 JSON.parse use-after-free when
 *     rejecting deeply nested malformed JSON, not catchable via try/catch),
 *     plus Dec 9 26.15.0 HTTP/2 and TLS fixes, Nov 11 26.13.1 HTTPS llhttp
 *     re-entrancy and HTTP/2 teardown fixes, and Oct 21 26.12.1 Brotli fix.
 *   - Node 24.22.3+: unaffected by CVE-2026-143945; includes Nov 11 24.22.3
 *     HTTPS llhttp re-entrancy / HTTP/2 fixes (CVE-2026-123864) and Oct 21
 *     24.22.1 Brotli/DNS/TLS fixes (CVE-2026-111497), matching SUSE BCI 24.
 *   - Node 22.23.5+: unaffected by CVE-2026-143945; includes Nov 11 22.23.5
 *     HTTPS llhttp re-entrancy / HTTP/2 fixes and Oct 21 22.23.4 Brotli fix.
 *
 * Lines 23 and 25 ended without fixes and remain refused. `NODE_ENGINES` is the
 * `engines.node` range of every package that runs Lolly on Node, enforced by
 * `tests/node-patch-level.test.ts`.
 */

/** The `engines.node` range: the minimum patched release of each supported line. */
export const NODE_ENGINES = '^22.23.5 || ^24.22.3 || >=26.15.1';

/** Minimum patched release per supported major line (alias kept for callers). */
export const BROTLI_FIXED_NODE: Readonly<Record<number, readonly [number, number, number]>> = Object.freeze({
  22: [22, 23, 5],
  24: [24, 22, 3],
  26: [26, 15, 1],
});

/** The same range in words, for messages and docs. */
export const NODE_FLOOR_WORDS = '22.23.5 or later on Node 22, 24.22.3 or later on Node 24, or 26.15.1 or later';

/** Pre-parse JSON container nesting ceiling for network and IPC entry points. */
export const MAX_JSON_NESTING_DEPTH = 128;

function parse(version: string): [number, number, number] | null {
  const parts = /^v?(\d+)\.(\d+)\.(\d+)/.exec(version.trim());
  return parts ? [Number(parts[1]), Number(parts[2]), Number(parts[3])] : null;
}

/** Whether `version` (process.versions.node form, "26.15.1") is inside `NODE_ENGINES`. */
export function nodeMeetsFloor(version: string): boolean {
  const parsed = parse(version);
  if (!parsed) return false;
  const [major, minor, patch] = parsed;
  const fixed = BROTLI_FIXED_NODE[major];
  if (fixed) return minor > fixed[1] || (minor === fixed[1] && patch >= fixed[2]);
  return major > 26;
}

/**
 * The refusal for `version`, or null when Lolly runs on that release. A version string that does
 * not parse is let through: Node always reports a parsable one, and a refusal on a string
 * this function cannot read would be a guess.
 */
export function unsupportedNodeMessage(version: string): string | null {
  const parsed = parse(version);
  if (!parsed || nodeMeetsFloor(version)) return null;
  return `Node ${parsed.join('.')} is no longer accepted: older Node releases carry known V8 JSON.parse, TLS, HTTP/2 and Brotli flaws (CVE-2026-143945, CVE-2026-123864, CVE-2026-111497). Use Node ${NODE_FLOOR_WORDS}.`;
}

/**
 * Scan `{` and `[` nesting in a single linear pass outside quoted strings and
 * throw `SyntaxError` before `JSON.parse()` is entered when depth exceeds `maxDepth`.
 */
export function assertJsonNestingDepth(text: string, maxDepth = MAX_JSON_NESTING_DEPTH): void {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (inString) {
      if (code === 0x5c) i += 1;
      else if (code === 0x22) inString = false;
      continue;
    }
    if (code === 0x22) {
      inString = true;
    } else if (code === 0x7b || code === 0x5b) {
      depth += 1;
      if (depth > maxDepth) {
        throw new SyntaxError(`JSON nesting depth exceeds maximum (${maxDepth})`);
      }
    } else if (code === 0x7d || code === 0x5d) {
      if (depth > 0) depth -= 1;
    }
  }
}

/** Enforce `MAX_JSON_NESTING_DEPTH` before calling `JSON.parse()`. */
export function parseBoundedJson(text: string, maxDepth = MAX_JSON_NESTING_DEPTH): unknown {
  assertJsonNestingDepth(text, maxDepth);
  return JSON.parse(text);
}
