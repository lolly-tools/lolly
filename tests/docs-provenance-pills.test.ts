// SPDX-License-Identifier: MPL-2.0
/**
 * The provenance-pill markup (`%entity{…}` / `%sig{…}` / `%act{…}` / `%file{…}` /
 * `%detail{…}`) and the BUILT pages that carry it.
 *
 * Two distinct failures put raw `%file{Gemini_Generated_Image….png}` in front of
 * a reader on 2026-07-31, and neither announced itself:
 *
 *  1. A typo'd or unclosed marker degrades to literal text. Markdown has no
 *     schema, so `%entty{Lolly}` renders as the characters `%entty{Lolly}`.
 *  2. `shells/web/public/info/` is COMMITTED, so an artifact built before the
 *     renderer existed shipped and served - the source was correct the whole
 *     time. Rebuilding fixed it, which is exactly what makes it easy to miss:
 *     nothing in the source tree looks wrong.
 *
 * So this checks both ends - the markers authors write, and the HTML that
 * actually ships. Failure (2) means: run `pnpm run build:info` and commit.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { extractC2paStore } from '../engine/src/c2pa-extract.ts';
import { verifyC2pa } from '../engine/src/c2pa-verify.ts';
import { C2PA_CHECK, defaultTrustAnchors, resolveVerdict } from '../engine/src/c2pa-verdict.ts';

const REPO = new URL('..', import.meta.url).pathname;
const DOCS = join(REPO, 'docs');
const BUILT = join(REPO, 'shells/web/public/info');

/** The kinds inline() in docs/build.ts knows how to render. */
const KINDS = ['entity', 'sig', 'act', 'file', 'detail'];
/** Not pills: version tokens, expanded before rendering (docs/version-tokens.ts,
 *  tests/docs-version-tokens.test.ts). */
const VERSION_TOKEN_KINDS = ['work', 'web', 'download'];

const mdFiles = readdirSync(DOCS).filter((f) => f.endsWith('.md'));

test('every provenance marker in docs/*.md uses a supported kind', () => {
  const bad: string[] = [];
  for (const f of mdFiles) {
    const src = readFileSync(join(DOCS, f), 'utf-8');
    // Any `%word{` that isn't a known kind - the shape an author typo takes.
    for (const m of src.matchAll(/%([a-zA-Z][a-zA-Z0-9_-]*)\{/g)) {
      if (!KINDS.includes(m[1]!) && !VERSION_TOKEN_KINDS.includes(m[1]!)) bad.push(`${f}: %${m[1]}{`);
    }
  }
  assert.deepEqual(bad, [], 'unknown pill kind - it would render as literal text');
});

test('every provenance marker in docs/*.md closes its brace', () => {
  const unbalanced: string[] = [];
  for (const f of mdFiles) {
    const src = readFileSync(join(DOCS, f), 'utf-8');
    for (const line of src.split('\n')) {
      const opens = [...line.matchAll(new RegExp(`%(${KINDS.join('|')})\\{`, 'g'))].length;
      if (!opens) continue;
      // Braces are only used by these markers in prose, so a line that opens N
      // pills must close at least N - an unclosed one swallows the rest of the line.
      const closes = (line.match(/\}/g) ?? []).length;
      if (closes < opens) unbalanced.push(`${f}: ${line.trim().slice(0, 60)}…`);
    }
  }
  assert.deepEqual(unbalanced, [], 'a marker is missing its closing brace');
});

// ── The shipped artifact ─────────────────────────────────────────────────────
// shells/web/public/info/ is committed, so these assert what READERS get, not
// what the source could produce. A failure here means the build output on disk
// is older than docs/ - rebuild with `pnpm run build:info`.

// English pages live behind door directories (plans/177 P1); the flat root now
// holds the landing, the redirect stubs and the generated side-door folders.
const DOORS = ['start', 'create', 'build', 'manage', 'operate', 'trust'];
const builtPages = existsSync(BUILT)
  ? [
      ...readdirSync(BUILT).filter((f) => f.endsWith('.html')),
      ...DOORS.flatMap((d) =>
        existsSync(join(BUILT, d))
          ? readdirSync(join(BUILT, d)).filter((f) => f.endsWith('.html')).map((f) => join(d, f))
          : []),
    ]
  : [];

/** The built HTML for one docs source file - its doored path when one exists,
 *  falling back to the flat root (the landing; a stub would false-negative). */
const builtFor = (mdFile: string): string | null => {
  const html = mdFile.replace(/\.md$/, '.html');
  for (const d of DOORS) {
    const p = join(BUILT, d, html);
    if (existsSync(p)) return p;
  }
  const flat = join(BUILT, html);
  return existsSync(flat) ? flat : null;
};

test('no built page ships an unrendered provenance marker', { skip: builtPages.length ? false : 'no built /info on disk' }, () => {
  const leaked: string[] = [];
  for (const f of builtPages) {
    const html = readFileSync(join(BUILT, f), 'utf-8');
    const m = new RegExp(`%(${KINDS.join('|')})\\{`).exec(html);
    if (m) leaked.push(`${f}: ${m[0]}`);
  }
  assert.deepEqual(leaked, [], 'stale or unrendered markup shipped - run `pnpm run build:info`');
});

test('a page whose source uses pills ships them as rendered spans', { skip: builtPages.length ? false : 'no built /info on disk' }, () => {
  // Pairs the source with its artifact, so "the build silently stopped emitting
  // pills" fails as loudly as "a marker leaked".
  for (const f of mdFiles) {
    const src = readFileSync(join(DOCS, f), 'utf-8');
    if (!new RegExp(`%(${KINDS.join('|')})\\{`).test(src)) continue;
    const built = builtFor(f);
    if (!built) continue;
    assert.match(readFileSync(built, 'utf-8'), /class="prov-pill prov-/,
      `${f} authors provenance pills but its built page has none - stale artifact?`);
  }
});

test('the markdown twin unwraps markers instead of shipping them', { skip: builtPages.length ? false : 'no built /info on disk' }, () => {
  // The twin is what an agent reads (llms.txt). It has no CSS, so a marker there
  // is pure noise wrapped around the words that carry the meaning.
  for (const f of mdFiles) {
    const src = readFileSync(join(DOCS, f), 'utf-8');
    if (!new RegExp(`%(${KINDS.join('|')})\\{`).test(src)) continue;
    const twin = join(BUILT, f);
    if (!existsSync(twin)) continue;
    const text = readFileSync(twin, 'utf-8');
    assert.doesNotMatch(text, new RegExp(`%(${KINDS.join('|')})\\{`), `${f}'s twin ships raw markers`);
    // The words inside the markers must survive the unwrap.
    const inner = /%entity\{([^{}]+)\}/.exec(src)?.[1];
    if (inner) assert.ok(text.includes(inner), `${f}'s twin lost the text inside a marker`);
  }
});

// ── The bytes behind the claim ───────────────────────────────────────────────
// A `%sig{}` pill is a statement ABOUT A FILE, and the two checks above only read
// the prose. docs/beatrice-warde.md ended the Warde narration's pill with "signed
// by Lolly" from the day it shipped while the .opus itself carried no C2PA store
// at all - the sentence was true of the page and false of the file, and every test
// here passed. Its sibling mp4 on the same page had been signed all along, so
// nothing looked odd either.
//
// So: whatever a signed pill names AND the page actually serves must carry a
// credential a reader can extract. A name that appears ONLY inside `%file{}` is an
// upstream source that ships nowhere (`iykyk.png`, a `Gemini_Generated_Image_*`) -
// the pill records where the bytes came from, and there is no file here to check.

/** Every non-page file under the built /info tree, indexed by basename. */
function indexBuiltMedia(dir: string, into = new Map<string, string>()): Map<string, string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) indexBuiltMedia(path, into);
    else if (!/\.(html|md|json|txt|js|css)$/.test(name) && !into.has(name)) into.set(name, path);
  }
  return into;
}

const builtMedia = existsSync(BUILT) ? indexBuiltMedia(BUILT) : new Map<string, string>();

/** Every file in a `%file{}` on a line that carries a `%sig{}` AND served by that
 *  page, with the docs line that points at the file. `path` is undefined when the
 *  built /info does not ship the file. */
function signedServedFiles(): Array<{ at: string; name: string; path: string | undefined }> {
  const out: Array<{ at: string; name: string; path: string | undefined }> = [];
  for (const f of mdFiles) {
    const src = readFileSync(join(DOCS, f), 'utf-8');
    // "Served by the page" = named somewhere OTHER than inside a %file{} marker,
    // i.e. in an <audio>/<video> src, an image path or a /info/ link.
    const outsidePills = src.replace(/%file\{[^{}]*\}/g, '');
    for (const [i, line] of src.split('\n').entries()) {
      if (!line.includes('%sig{')) continue;
      for (const m of line.matchAll(/%file\{([^{}]+)\}/g)) {
        const name = m[1]!.trim();
        if (!outsidePills.includes(name)) continue;   // upstream source, not shipped
        out.push({ at: `${f}:${i + 1}`, name, path: builtMedia.get(name) });
      }
    }
  }
  return out;
}

test('every file a signed pill names and the page serves carries a Content Credential',
  { skip: builtMedia.size ? false : 'no built /info on disk' }, () => {
  const unsigned: string[] = [];
  const missing: string[] = [];
  for (const { at, name, path } of signedServedFiles()) {
    if (!path) { missing.push(`${at} ${name}`); continue; }
    if (!extractC2paStore(new Uint8Array(readFileSync(path)))) unsigned.push(`${at} ${name}`);
  }
  assert.deepEqual(missing, [], 'a signed pill names a file the built /info does not ship');
  assert.deepEqual(unsigned, [], 'a pill says the file is signed but the file carries no C2PA store');
});

// ── The credential behind the claim ──────────────────────────────────────────
// A store being present is not the same as a credential a reader can check.
// not-a-pipe.webp kept its store the whole time, yet its on-device certificate
// lapsed on 2026-09-16 and Verify read "Credential expired" under a caption that
// says "signed by Lolly"; the presence check above still passed.
//
// So each signed, served file is verified the way Verify reads it (verifyC2pa with
// the Lolly root pinned, then resolveVerdict), and must resolve to an intact
// verdict: expired, invalid and the softened likely-Lolly state all fail. Its
// signing certificate must also stay valid for RENEW_MARGIN_DAYS beyond today, so
// a lapse fails here while there is still time to re-sign the file
// (scripts/sign-docs-media.ts) instead of after readers have seen the warning.

const RENEW_MARGIN_DAYS = 60;
const DAY_MS = 24 * 3600 * 1000;

test(`every file a signed pill names verifies intact and stays valid for ${RENEW_MARGIN_DAYS} more days`,
  { skip: builtMedia.size ? false : 'no built /info on disk' }, async () => {
  const anchors = defaultTrustAnchors({ includeLollyRoot: true });
  const renewBy = Date.now() + RENEW_MARGIN_DAYS * DAY_MS;
  const broken: string[] = [];
  const expiring: string[] = [];
  let checked = 0;
  for (const { at, name, path } of signedServedFiles()) {
    if (!path) continue;   // the presence test above reports a missing file
    const report = await verifyC2pa(new Uint8Array(readFileSync(path)), { trustAnchors: anchors });
    if (!report.found) continue;   // and an unsigned one
    checked++;
    const verdict = resolveVerdict(report);
    // tone 'good' is every intact state (valid, trusted, lolly, delivered); expired
    // and likely-Lolly are 'warn', invalid is 'bad'.
    if (verdict.state === 'expired' || verdict.state === 'invalid' || verdict.tone !== 'good') {
      const failing = report.checks.filter((c) => !c.ok && c.code !== C2PA_CHECK.signingCredentialUntrusted).map((c) => c.code);
      broken.push(`${at} ${name}: ${verdict.state} (${failing.join(', ') || report.state})`);
    }
    const notAfter = Date.parse(report.signer?.notAfter ?? '');
    if (!Number.isFinite(notAfter) || notAfter < renewBy) {
      expiring.push(`${at} ${name}: signing certificate valid until ${report.signer?.notAfter ?? 'an unreadable date'}`);
    }
  }
  assert.ok(checked > 0, 'no signed, served file was verified - the pill scan found nothing to check');
  assert.deepEqual(broken, [], 'a pill says the file is signed but its credential does not verify intact');
  assert.deepEqual(expiring, [], `a signed file's certificate lapses within ${RENEW_MARGIN_DAYS} days - re-sign it before readers see "Credential expired"`);
});
