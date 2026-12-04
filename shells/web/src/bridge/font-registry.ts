// SPDX-License-Identifier: MPL-2.0
/**
 * Which font file backs an outlined text run - the shell's answer to "vector
 * export needs an actual sfnt, not a CSS family name".
 *
 * Exports vectorise text (`Vector = text-as-paths`): HarfBuzz shapes the run and
 * we emit a <path>. That needs the FONT FILE, and until now only the SUSE statics
 * were resolvable - so a brand wearing a Google font (or the platform default,
 * Outfit) silently fell back to an SVG <text> element naming a family the
 * recipient's machine probably doesn't have. This module closes that hole: it
 * resolves a computed `font-family` stack to a fetchable sfnt URL, in order:
 *
 *   1. a pinned release
 *   2. the active system's own faces, unless the system is locked
 *   3. the active pack's font table
 *   4. platform faces
 *
 * A pack with no font rows keeps the existing catalog file lookup.
 * Uploaded font files need more than a lookup:
 *
 * **woff2 is not sfnt.** HarfBuzz cannot read it - feeding it a wOF2 blob yields
 * .notdef for every glyph (a silently blank export). Google Fonts serves woff2
 * to every browser and a browser cannot ask for anything else (`User-Agent` is a
 * forbidden fetch header), so we decompress on-device through node-shell's
 * `woff2.ts`, which checks the file's declared sizes before the Rust decoder module
 * (wasm/woff2-kernel, ~123 KB gz, fetched and compiled once, each font decoded in
 * a worker of its own) runs and checks the sfnt it returns - no network, works
 * offline, loads only when a vector export actually needs a face. The resulting sfnt is kept as an
 * object URL for the session, never persisted (it's ~2.5× the woff2 we already
 * store).
 *
 * **Google's faces are variable and subsetted.** A family arrives as one file per
 * unicode subset, each carrying the whole `wght` axis - and the subsets are
 * DISJOINT: the `latin` file has no `Ł`, the `latin-ext` file has no ASCII, so
 * no single face can draw "Łódź". We therefore return an ordered CHAIN (the face
 * covering most of the run first) which host.text shapes segment by segment, the
 * way a browser resolves fallback. The run's computed weight rides along as a
 * variation (`wght=700`) - without it every weight would outline at the face's
 * default instance.
 *
 * Resolution is async (a face may need decompressing) and memoised per asset.
 * Anything unresolvable returns null, and the caller keeps its existing fallback.
 */

import { selectFontFaces, type AssetFontFace, type FontStandIn } from '../../../../engine/src/font-assets.ts';
import { packFontFaces, packFontBytes, packFontStandIns, packFontsLocked, packFontsRevision } from '../lib/register-pack-fonts.ts';
import { instanceFetch } from '../lib/instance.ts';
import { openDB } from './db.ts';
// Static and safe: register-user-fonts only reaches THIS module through a dynamic
// import, so there is no evaluation cycle, and the boot graph stays as it was.
import { isFontOf } from '../lib/register-user-fonts.ts';
import { selectAdoptionFonts } from '../lib/design-system/adoption-fonts.ts';
import { resolveSuseFontUrl, suseStaticWeight } from './text-svg.ts';
import type { FontStyleSlice } from './text-svg.ts';
import { discoverFontFaces } from './fontface-discovery.ts';
import { parseFontFamilies, pickFaces, weightRange } from '@lolly-tools/node-shell/font-faces';
import type { PinnedAsset } from '../../../../engine/src/design-version.ts';
import { pinnedFontAliases, verifyPinnedFontBytes } from '../../../../engine/src/token-font-pins.ts';

/**
 * WHICH source face a run resolved to, as identity rather than bytes.
 *
 * `VectorFont.url` is the thing HarfBuzz shapes: for a user face that is an object URL
 * holding the DECOMPRESSED sfnt, and subsetting (planned) will narrow it further - so it
 * is the wrong handle for "which font did this design depend on". This is the right one:
 * the family/weight/style as declared plus the SOURCE file the registry read, which is
 * what a `.lolly` reproducibility receipt records and what another machine has to be
 * able to find again.
 */
export interface VectorFontFace {
  family: string;
  /** '400', or a variable face's range ('100 900') - the face's own declaration. */
  weight: string;
  style: string;
  source: 'catalog' | 'user' | 'platform';
  /** The source file's URL, when it has one (a user face's bytes live in IndexedDB). */
  file?: string;
  /** IndexedDB asset id for a user face. */
  assetId?: string;
}

/** A face resolved for one run: the sfnt to shape with, plus its axis settings. */
export interface VectorFont {
  reportWhy?: 'no-file' | 'no-glyph';
  /** The family that draws in place of the asked one, which has no file, as a font row gives (plan 376). */
  standIn?: string;
  url: string;
  /** HarfBuzz variation strings for a variable face, e.g. `['wght=700']`. */
  variations?: string[];
  /** Sibling subsets of the same family, for characters `url` doesn't cover
   *  (Google's `latin` file has no `Ł`; its `latin-ext` file has no ASCII). A `fill`
   *  entry draws only what the faces before it cannot (font-fill.ts). */
  fallbacks?: Array<{ fontUrl: string; variations?: string[]; face?: VectorFontFace; fill?: boolean }>;
  /** The SOURCE face behind `url` - see VectorFontFace. Identity only; nothing in the
   *  outlining path reads it. */
  face?: VectorFontFace;
}

/** One stored face as the registry models it. */
export interface RegistryFace {
  pack?: AssetFontFace;
  /** Set when this pack face draws a family with no file of its own: the face's own family. */
  standIn?: string;
  /** Asset id for a user face; '' for a platform / discovered face. */
  assetId: string;
  /** Static URL for a platform face; '' when the bytes come from IndexedDB / a src URL. */
  staticUrl: string;
  /** The `url()` of a face DISCOVERED in a document `@font-face`; '' otherwise. Fetched
   *  + woff2-decompressed on demand, memoised under `src:${srcUrl}`. */
  srcUrl?: string;
  weight: string;   // '400' or a variable range '100 900'
  style: string;    // 'normal' | 'italic'
  unicodeRange: string;
}

const releaseFaces = new Map<string, RegistryFace[]>();
const releaseLoads = new Map<string, Promise<void>>();

/** Install exact release bytes under isolated names for CSS and vector shaping. */
export async function registerReleaseFonts(pins: readonly PinnedAsset[], readBlob: (id: string) => Promise<Blob | null>): Promise<void> {
  const aliases = await pinnedFontAliases(pins);
  for (const [family, alias] of aliases) {
    const faces = pins.filter(p => p.font?.family.toLowerCase() === family);
    const key = JSON.stringify([alias, faces.map(p => [p.id, p.frozenId, p.sha256, p.font])]);
    let loading = releaseLoads.get(key);
    if (!loading) {
      loading = (async () => {
        const records: RegistryFace[] = [];
        const css: FontFace[] = [];
        for (const pin of faces) {
          const assetId = pin.frozenId ?? pin.id;
          const blob = await readBlob(assetId);
          await verifyPinnedFontBytes(pin, blob ? new Uint8Array(await blob.arrayBuffer()) : null);
          const face = pin.font!;
          records.push({ assetId, staticUrl: '', weight: face.weight, style: face.style, unicodeRange: face.unicodeRange ?? '' });
          if (typeof FontFace !== 'undefined') {
            const font = new FontFace(alias, await blob!.arrayBuffer(), { weight: face.weight, style: face.style, ...(face.unicodeRange ? { unicodeRange: face.unicodeRange } : {}) });
            await font.load(); css.push(font);
          }
        }
        if (css.length && (!('add' in document.fonts) || typeof document.fonts.add !== 'function')) throw new Error('This host cannot install pinned fonts.');
        for (const font of css) if ('add' in document.fonts && typeof document.fonts.add === 'function') document.fonts.add(font);
        releaseFaces.set(alias.toLowerCase(), records);
      })().catch(error => { releaseLoads.delete(key); throw error; });
      releaseLoads.set(key, loading);
    }
    await loading;
  }
}

// The shell's own default faces (styles/fonts.css + tokens.css `--font-brand`).
// Each is shipped as a variable TTF beside the woff2s precisely so it needs no
// decoding. No unicode-range: these are whole builds, and the .notdef guard in
// the callers catches anything they can't draw.
//
// SUSE is the platform default face as of 2026-08-10 and BOTH slants are listed.
// That completeness matters for two separate reasons. First, `pickFaces` is strict
// about slant, so an italic run needs a real italic entry - Outfit has none
// (upright-only family), which is exactly why italic runs used to fall back to
// an SVG <text> element. Second, `buildRegistry` skips @font-face discovery for
// any family already backed by bytes here: registering only the upright face
// would SHADOW the italic woff2 discovered from fonts.css and reintroduce the
// very hole this fixes. Add slants in pairs or not at all.
//
// Outfit stays registered (still on disk, still in fonts.css) so a saved session
// or brand doc that names it keeps resolving to real outlines. It is no longer
// the default, and it still cannot outline italic - the family has no such file.
//
// Exported for tests/platform-font-default.test.ts, which pins the two invariants
// the paragraph above only ASSERTS in prose: the default family declares both
// slants, and every staticUrl here names a file that is actually on disk. Both
// fail silently at runtime (a run just keeps its <text> element and the export
// still "succeeds"), so a guard is the only thing that can notice.
export const PLATFORM_FACES: Record<string, RegistryFace[]> = {
  suse: [
    { assetId: '', staticUrl: '/fonts/SUSE[wght].ttf', weight: '100 900', style: 'normal', unicodeRange: '' },
    { assetId: '', staticUrl: '/fonts/SUSE-Italic[wght].ttf', weight: '100 900', style: 'italic', unicodeRange: '' },
  ],
  outfit: [{ assetId: '', staticUrl: '/fonts/Outfit[wght].ttf', weight: '100 900', style: 'normal', unicodeRange: '' }],
};

// ── Pure helpers (exported for tests) ────────────────────────────────────────
// They live in node-shell's font-faces.ts, so url-shot's page walk chooses a captured
// page's faces by the same rule this registry uses for the app's own.
export { parseFontFamilies, parseUnicodeRange, rangesCover, coverageCount, pickFaces } from '@lolly-tools/node-shell/font-faces';

// ── The registry ─────────────────────────────────────────────────────────────

/** family (lowercased) → faces. Rebuilt after any font install/removal. */
let registryPromise: Promise<Map<string, RegistryFace[]>> | null = null;
/** assetId → object URL of the DECOMPRESSED sfnt (session-lived). */
const sfntUrls = new Map<string, string>();
/** assetId → in-flight decompression, so two runs never decode the same face twice. */
const sfntPending = new Map<string, Promise<string>>();

async function buildRegistry(): Promise<Map<string, RegistryFace[]>> {
  const systemFaces = new Map<string, RegistryFace[]>();
  try {
    const db = await openDB();
    const records = await db.getAll('user-assets') as Array<{
      id: string; type: string; meta?: Record<string, unknown>; trashedAt?: string;
    }>;
    // Only the ACTIVE design system's faces resolve for vector export (plans/186
    // section 3.2): two systems may both hold "Inter" under their own namespaces,
    // and the one on screen is the one an outline must come from. The pointer is
    // read straight off the profile KV store, the way this module already reads
    // the user-assets store - it has no host. A device with no pointer yet is a
    // legacy install whose rows all belong to `default`.
    let systemId: string | null = null;
    try {
      const stored = await db.get('profile', 'active-design-system');
      systemId = typeof stored === 'string' && stored ? stored : null;
    } catch { systemId = null; }
    const activeSystem = systemId ? await db.get('design-systems', systemId) : null;
    const localFaces = records.filter(r => r.type === 'font' && isFontOf(r.id, systemId) && !r.trashedAt && !(activeSystem?.source.kind === 'hosted' && activeSystem.source.fontAssets && r.meta?.source === 'hosted-font'));
    for (const r of selectAdoptionFonts(localFaces, activeSystem?.importedFonts)) {
      const family = String(r.meta?.family ?? '').trim();
      if (!family) continue;
      const key = family.toLowerCase();
      // A user font SHADOWS a platform face of the same name - they installed it.
      const list = systemFaces.get(key) ?? [];
      list.push({
        assetId: r.id,
        staticUrl: '',
        weight: String(r.meta?.weight ?? '400'),
        style: String(r.meta?.style ?? 'normal'),
        unicodeRange: String(r.meta?.unicodeRange ?? ''),
      });
      systemFaces.set(key, list);
    }
  } catch { /* IDB unavailable - platform faces still resolve */ }

  // Stand-ins join before the page's faces are read: the page's own rule for a stand-in
  // gives the family it stands in for, and must not read as that family's file.
  const byFamily = withStandInFaces(registryWithPackFonts(PLATFORM_FACES, systemFaces, packFontFaces(), packFontsLocked()), packFontStandIns());

  // Discover arbitrary @font-face families in the live document (brand fonts, system
  // webfonts, embedded data: faces) so they vectorise too - not just SUSE/user/Outfit.
  // Skip any family already backed by real bytes (SUSE's hardcoded branch, Outfit's
  // platform face, an installed user font): those take precedence and are complete.
  for (const f of discoverFontFaces()) {
    // SUSE Mono is NOT excluded here: its hardcoded /catalog static branch in
    // resolveVectorFont only holds under a brand that ships the TTFs, and under
    // lolly-start the shell-served SUSEMono woff2 discovered from fonts.css is
    // the only outlineable source. (SUSE *sans* no longer relies on discovery - 
    // it is a complete two-slant PLATFORM_FACES entry, so the check below skips
    // it deliberately.) The bytes-backed precedence check still lets a real
    // static win.
    const existing = byFamily.get(f.family);
    if (existing?.some((e) => e.assetId || e.staticUrl || e.pack)) continue;
    const list = existing ?? [];
    list.push({ assetId: '', staticUrl: '', srcUrl: f.srcUrl, weight: f.weight, style: f.style, unicodeRange: f.unicodeRange });
    byFamily.set(f.family, list);
  }
  return byFamily;
}

/**
 * A family no source has a face for takes the faces a pack row gives as its stand-in
 * (plan 376). The shell passes the page registration's own choice (`packFontStandIns`),
 * so outlines and the preview draw the same letters.
 */
export function withStandInFaces(byFamily: Map<string, RegistryFace[]>, standIns: readonly FontStandIn[]): Map<string, RegistryFace[]> {
  for (const item of standIns) {
    const key = item.asked.toLowerCase();
    if (byFamily.get(key)?.length) continue;
    byFamily.set(key, item.faces.map(row => ({ pack: row, standIn: item.family, assetId: '', staticUrl: '', weight: row.weight, style: row.style, unicodeRange: '' })));
  }
  return byFamily;
}

/** Combine whole families using the engine's source order. */
export function registryWithPackFonts(platform: Record<string, RegistryFace[]>, system: ReadonlyMap<string, RegistryFace[]>, pack: readonly AssetFontFace[], locked: boolean): Map<string, RegistryFace[]> {
  const packByFamily = new Map<string, RegistryFace[]>();
  for (const row of pack) {
    const key = row.family.toLowerCase();
    const list = packByFamily.get(key) ?? [];
    list.push({ pack: row, assetId: '', staticUrl: '', weight: row.weight, style: row.style, unicodeRange: '' });
    packByFamily.set(key, list);
  }
  const keys = new Set([...Object.keys(platform), ...system.keys(), ...packByFamily.keys()]);
  return new Map([...keys].map(key => [key, [...selectFontFaces({ system: system.get(key), pack: packByFamily.get(key), platform: platform[key] }, locked)]]));
}

/** url → "these bytes are actually a font". A dev/dist server's SPA fallback
 *  answers a MISSING catalog font with 200 text/html, so `resp.ok` is not the
 *  question - "is it a font" is. Memoised per url. */
const urlProbes = new Map<string, Promise<boolean>>();
export function isFontContentType(ct: string): boolean {
  const t = ct.toLowerCase();
  return t !== '' && !t.startsWith('text/') && !t.includes('html');
}
export async function fontUrlUsable(url: string): Promise<boolean> {
  let p = urlProbes.get(url);
  if (!p) {
    p = (async () => {
      try {
        const r = await fetch(url, { method: 'HEAD' });
        return r.ok && isFontContentType(r.headers.get('content-type') ?? '');
      } catch { return false; }
    })();
    urlProbes.set(url, p);
  }
  return p;
}

/**
 * A registry face as IDENTITY (see VectorFontFace). `family` is the name the run's CSS
 * asked for - the registry keys by lowercased family, and the receipt should read as the
 * design wrote it.
 *
 * ponytail: the CHAIN's leader only. A run split across disjoint Google subsets genuinely
 * uses its siblings too; record them as separate entries if a receipt ever has to prove a
 * mixed-script line, which needs the fallbacks to carry faces as well.
 */
function describeFace(family: string, face: RegistryFace): VectorFontFace {
  const file = face.pack?.url || face.staticUrl || face.srcUrl || '';
  return {
    family,
    weight: face.weight,
    style: face.style,
    source: face.pack ? 'catalog' : face.assetId ? 'user' : file.includes('/catalog/') ? 'catalog' : 'platform',
    ...(file ? { file } : {}),
    ...(face.assetId ? { assetId: face.assetId } : {}),
  };
}

/**
 * The SOURCE font file's bytes for a resolved face, or null when there are none to read.
 *
 * Deliberately NOT `VectorFont.url`: that is the decompressed (and, once subsetting
 * ships, narrowed) sfnt HarfBuzz shapes. A dependency is identified by the face as
 * shipped, so a user font is read back from IndexedDB as the woff2/ttf that was stored
 * and a platform/catalog face is fetched as the file on disk.
 */
export async function faceSourceBytes(face: VectorFontFace): Promise<Uint8Array | null> {
  try {
    if (face.source === 'user' && face.assetId) {
      const db = await openDB();
      const rec = await db.get('user-assets', face.assetId) as { blob?: Blob } | undefined;
      return rec?.blob ? new Uint8Array(await rec.blob.arrayBuffer()) : null;
    }
    if (!face.file) return null;
    const resp = await instanceFetch(face.file);
    if (!resp.ok) return null;
    return new Uint8Array(await resp.arrayBuffer());
  } catch { return null; }
}

/** Discover newly mounted font faces without revoking URLs an export is using. */
let fontRegistryRevision = 0;
export function fontRegistryGeneration(): number { return fontRegistryRevision; }
export function refreshFontRegistry(): void { fontRegistryRevision++; registryPromise = null; }

/** Drop the cached registry (and every decoded face) after an install/removal. */
export function bustFontRegistry(): void {
  fontRegistryRevision++;
  registryPromise = null;
  for (const url of sfntUrls.values()) URL.revokeObjectURL(url);
  sfntUrls.clear();
  sfntPending.clear();
  urlProbes.clear();
}

/**
 * The face's bytes as a fetchable URL. A platform face is already an sfnt on
 * disk; a user face is a stored woff2 that must be decompressed first (once per
 * session, memoised - including the in-flight promise, so concurrent runs of an
 * export share the single decode).
 */
async function faceUrl(face: RegistryFace): Promise<string> {
  if (face.staticUrl) return face.staticUrl;
  // A user face is keyed by its asset id; a discovered @font-face by its src URL.
  const cacheKey = (face.pack ? `pack:${JSON.stringify(face.pack)}` : '') || face.assetId || (face.srcUrl ? `src:${face.srcUrl}` : '');
  if (!cacheKey) throw new Error('font-registry: face has no bytes source');
  const cached = sfntUrls.get(cacheKey);
  if (cached) return cached;
  const pending = sfntPending.get(cacheKey);
  if (pending) return pending;

  const job = (async () => {
    let bytes: Uint8Array;
    if (face.pack) {
      bytes = new Uint8Array(await packFontBytes(face.pack));
    } else if (face.assetId) {
      const db = await openDB();
      const rec = await db.get('user-assets', face.assetId) as { blob?: Blob } | undefined;
      if (!rec?.blob) throw new Error(`font-registry: no bytes for ${face.assetId}`);
      bytes = new Uint8Array(await rec.blob.arrayBuffer());
    } else {
      // A discovered face: fetch its declared url() (same-origin or data:; a CORS-blocked
      // cross-origin src throws → the family is skipped, keeping the <text> fallback).
      const resp = await fetch(face.srcUrl!);
      if (!resp.ok) throw new Error(`font-registry: fetch ${face.srcUrl} → ${resp.status}`);
      bytes = new Uint8Array(await resp.arrayBuffer());
    }
    // Already an sfnt (a hand-uploaded TTF/OTF, or a static webfont)? The woff2 magic is
    // 'wOF2'; anything else goes to HarfBuzz untouched. (woff1 'wOFF' isn't decompressed
    // here - Google/brand @font-face serve woff2, and HarfBuzz can't read woff1 either, so
    // a woff1-only face falls through to the caller's <text> fallback via a .notdef.)
    const isWoff2 = bytes[0] === 0x77 && bytes[1] === 0x4f && bytes[2] === 0x46 && bytes[3] === 0x32;
    // Reject non-font bytes outright (an SPA fallback serves HTML at 200 - base64ing
    // that into a Blob mints a "font" HarfBuzz chokes on far less legibly). sfnt
    // magics: 00 01 00 00 (TrueType), OTTO, true, ttcf; woff1 stays rejected as before.
    const magic = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0);
    const isSfnt = magic === 'OTTO' || magic === 'true' || magic === 'ttcf'
      || (bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0);
    if (!isWoff2 && !isSfnt) throw new Error(`font-registry: ${cacheKey} is not an sfnt/woff2 (magic "${magic}")`);
    const sfnt = isWoff2
      ? await (await import('@lolly-tools/node-shell/woff2')).decodeWoff2(bytes)
      : bytes;
    const url = URL.createObjectURL(new Blob([sfnt as BlobPart], { type: 'font/otf' }));
    sfntUrls.set(cacheKey, url);
    return url;
  })().finally(() => sfntPending.delete(cacheKey));

  sfntPending.set(cacheKey, job);
  return job;
}

/**
 * Resolve a computed style + the text it will render into the sfnt that can
 * outline it, or null when nothing can (the caller falls back to <text>).
 *
 * Families are tried IN CASCADE ORDER - the first one that resolves wins, which
 * is what the browser does when it picks a face. (The old SUSE-only resolver
 * substring-matched the whole stack, so a brand stack ending in the `--font-mono`
 * tail could wrongly claim a SUSE face for a run drawn in Inter.)
 */
export async function resolveVectorFont(style: FontStyleSlice, text: string): Promise<VectorFont | null> {
  const families = parseFontFamilies(style.fontFamily);
  const faces = await registryFaces();
  let reportWhy: 'no-file' | 'no-glyph' = 'no-file';
  for (const [i, family] of families.entries()) {
    const resolved = await tryFamily(family, style, text, faces);
    if (resolved) return i ? { ...resolved, reportWhy } : resolved;
    if (i === 0) {
      const list = selectFontFaces({ release: releaseFaces.get(family.toLowerCase()), platform: faces.get(family.toLowerCase()) });
      if (list.some(face => face.style === (style.fontStyle === 'italic' || style.fontStyle === 'oblique' ? 'italic' : 'normal')) && !pickFaces([...list], style, text).length) reportWhy = 'no-glyph';
    }
  }
  // Owner rule (Andy, 2026-08-24): tool text renders in the ACTIVE BRAND's
  // faces, never anything else. A stack that reaches its generic tail with
  // nothing resolved (e.g. "ui-monospace, Menlo, Consolas, monospace") used to
  // keep the <text> fallback, so a PDF viewer substituted whatever it liked.
  // Map each generic onto the brand's own stack for that role (the chrome vars
  // brand-vars.ts derives from the brand's font tokens) and try those faces.
  // Serif has no brand role, so a serif-only stack still falls back to <text>.
  for (const family of families) {
    const role = genericFontRole(family);
    if (!role) continue;
    for (const fam of brandRoleStack(role)) {
      if (genericFontRole(fam)) continue; // the brand stack ends in generics too
      const resolved = await tryFamily(fam, style, text, faces);
      if (resolved) return families.length && !genericFontRole(families[0]!) ? { ...resolved, reportWhy } : resolved;
    }
  }
  return null;
}

/**
 * The document's faces as a short key: each FontFace in `document.fonts` (which holds every
 * `@font-face` rule's face as well as the faces a script added) by identity, with its
 * family, weight and style. A rule whose source changes makes a new FontFace, so the key
 * changes even when the family, weight and style stay the same. '' with no document (Node,
 * a worker).
 */
const faceIds = new WeakMap<object, number>();
let nextFaceId = 0;
export function documentFontsKey(fonts: Iterable<{ family: string; weight: string; style: string }> | null | undefined): string {
  if (!fonts) return '';
  let key = '';
  for (const face of fonts) {
    let id = faceIds.get(face);
    if (id === undefined) { id = ++nextFaceId; faceIds.set(face, id); }
    key += `${id}\u0000${face.family}\u0000${face.weight}\u0000${face.style}\u0001`;
  }
  return key;
}
let registryFontsKey = '';
let registryPackRevision: number | undefined;

/**
 * The registry, built once per generation; an unreadable store answers with no faces.
 * A face added to the page after the registry was built (a tool's own `@font-face`, the
 * fonts a Sandbox pen declares in its export mirror) starts a new generation, the way
 * refreshFontRegistry does, so the face outlines instead of falling back to live text in
 * a family the reader may not have.
 */
async function registryFaces(): Promise<Map<string, RegistryFace[]>> {
  let key = '';
  try { key = documentFontsKey((globalThis as { document?: { fonts?: Iterable<FontFace> } }).document?.fonts); } catch { key = ''; }
  // The first read of the pack's font table is not a change to the table: the registry is
  // built from what the table holds now. Only a later change starts a new generation.
  const packRevision = packFontsRevision();
  registryPackRevision ??= packRevision;
  if (key !== registryFontsKey || registryPackRevision !== packRevision) {
    registryPackRevision = packRevision;
    registryFontsKey = key;
    refreshFontRegistry();
  }
  const registry = (registryPromise ??= buildRegistry());
  try { return await registry; }
  catch { registryPromise = null; return new Map(); }
}

/** One family's chain for `text` on its own, or null when no face of it resolves here. */
export async function resolveFamilyChain(family: string, style: FontStyleSlice, text: string): Promise<VectorFont | null> {
  return tryFamily(family, style, text, await registryFaces());
}

/** One family's chain for `text`, or null when this registry holds no face that can draw the text. */
async function tryFamily(family: string, style: FontStyleSlice, text: string, faces: Map<string, RegistryFace[]>): Promise<VectorFont | null> {
  const key = family.toLowerCase();
  const list = selectFontFaces({ release: releaseFaces.get(key), platform: faces.get(key) });
  const hasTableSource = list.some(face => face.pack || face.assetId) || releaseFaces.has(key);
  if (!hasTableSource && (key === 'suse' || key === 'suse mono')) {
    // The catalog statics only exist under a brand that ships them; elsewhere
    // the path SPA-falls-back to an HTML page, so probe before trusting it and
    // otherwise fall THROUGH to the registry (the shell-served SUSEMono woff2
    // discovered from fonts.css outlines fine once decompressed).
    const url = resolveSuseFontUrl({ ...style, fontFamily: family });
    if (url && await fontUrlUsable(url)) {
      // The face states the weight of the static file picked, which may be a nearer cut than the request.
      const weight = String(suseStaticWeight(parseInt(style.fontWeight ?? '', 10) || 400, key === 'suse mono'));
      return { url, face: { family, weight, style: style.fontStyle ?? 'normal', source: 'catalog', file: url } };
    }
  }
  if (!list?.length) return null;
  const chain = pickFaces([...list], style, text);
  if (!chain.length) {
    if (releaseFaces.has(key)) throw new Error('The pinned release has no face for this text and slant.');
    return null;
  }
  try {
    // Decode every face in the chain up front; a failure anywhere means this
    // family can't be trusted to draw the run, so try the next one.
    const urls = await Promise.all(chain.map(c => faceUrl(c.face)));
    const [primary, ...rest] = chain.map((c, i) => ({ fontUrl: urls[i]!, variations: c.variations, face: describeFace(family, c.face) }));
    const standIn = chain[0]!.face.standIn;
    return {
      ...(standIn ? { standIn } : {}),
      url: primary!.fontUrl,
      ...(primary!.variations ? { variations: primary!.variations } : {}),
      ...(rest.length ? { fallbacks: rest } : {}),
      face: describeFace(family, chain[0]!.face),
    };
  } catch (error) {
    if (releaseFaces.has(key)) throw error;
    return null; // this family's bytes are unreadable - try the next family
  }
}

/**
 * Which brand type role a CSS generic (or generic-like ui- family) stands in
 * for. Pure, so the mapping is testable; the resolution itself stays in
 * resolveVectorFont. Named platform faces (Menlo, Consolas, ...) are NOT
 * mapped: naming a face is a choice, reaching a generic is a shrug.
 */
export function genericFontRole(family: string): 'sans' | 'mono' | null {
  switch (family.toLowerCase()) {
    case 'monospace':
    case 'ui-monospace':
      return 'mono';
    case 'sans-serif':
    case 'system-ui':
    case 'ui-sans-serif':
      return 'sans';
    default:
      return null;
  }
}

/** The active brand's family stack for a type role, read from the chrome vars
 *  (tokens.css defaults; brand-vars.ts overrides them per brand). */
export function brandRoleStack(role: 'sans' | 'mono'): string[] {
  let raw = '';
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      raw = getComputedStyle(document.documentElement)
        .getPropertyValue(role === 'mono' ? '--font-mono' : '--font-brand');
    }
  } catch { /* a headless DOM without getComputedStyle: use the platform default */ }
  const fams = parseFontFamilies(raw.trim());
  return fams.length ? fams : (role === 'mono' ? ['SUSE Mono'] : ['SUSE']);
}

/** All subsets of the requested family instance, without adding fallback families. */
export async function characterFontFiles(family: string, weight = 400): Promise<string[]> {
  const faces = selectFontFaces({ release: releaseFaces.get(family.toLowerCase()), platform: (await registryFaces()).get(family.toLowerCase()) });
  const upright = faces.filter(face => face.style !== 'italic');
  const variable = upright.filter(face => weightRange(face.weight));
  const nearest = upright.reduce<RegistryFace | null>((a, b) => !a || Math.abs(parseInt(b.weight, 10) - weight) < Math.abs(parseInt(a.weight, 10) - weight) ? b : a, null);
  const chosen = variable.length ? variable : upright.filter(face => face.weight === nearest?.weight);
  if (chosen.length) return Promise.all(chosen.map(faceUrl));
  const url = resolveSuseFontUrl({ fontFamily: family, fontWeight: String(weight), fontStyle: 'normal' });
  return url && await fontUrlUsable(url) ? [url] : [];
}
