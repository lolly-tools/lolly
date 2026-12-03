// SPDX-License-Identifier: MPL-2.0
import { rememberTextFaces } from './text-report-facts.ts';
import { base64ToBytes } from '../../../engine/src/bytes.ts';
/**
 * host.text (Node): text-to-path bridge primitive for the CLI + TUI.
 *
 * A faithful port of the web shell's createTextAPI (shells/web/src/bridge/text.ts):
 * the SAME HarfBuzz-WASM shaping, so a tool that outlines text via host.text renders
 * byte-for-byte the same in the terminal as in the browser. HarfBuzz loads in Node
 * unchanged (its emscripten glue reads harfbuzz.wasm via fs when ENVIRONMENT_IS_NODE).
 * The ONLY difference from the web module is how a font URL becomes bytes: the browser
 * fetches it from the origin, here we read it off disk under the repo root.
 *
 * This is what makes brand-lockup (and any host.text-in-hooks tool) render in the Node
 * shells instead of silently emitting an empty SVG. See the P2 gap in the shell audit.
 *
 * Scope: sfnt fonts (ttf/otf), which is every brand font a headless shell can reach:
 * brand-lockup's tool-local SUSE-*.otf, the catalog SUSE-*.ttf statics, and the shell's
 * platform faces (SUSE variable, Outfit). A woff2 file is decoded first, which is how the
 * fallback fonts in community/fallback-fonts reach HarfBuzz here.
 */

import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { catalogFile, contentRoots, contentUrlFile } from './content-roots.ts';
import { shapingSegments } from './text-bidi.ts';
import { fillSegments } from './fallback-fonts.ts';
import { readNodeFontTable, tableFont, tableStandIn } from './pack-fonts.ts';

import type { AssetsAPI, TextAPI, TextPathCluster } from '@lolly-tools/core/host-v1';
import { createTextCompositionAPI } from './text-composition.ts';
import { createGlyphCache } from './text-glyphs.ts';
import { nodeWoff2Runner, useNodeWoff2Runner } from './woff2-node.ts';
import { strikeMetricsFact, type StrikeMetrics } from '../../../engine/src/text-decoration.ts';
import type { Blob as HbBlob, Face as HbFace, Font as HbFont, Feature as HbFeature } from 'harfbuzzjs';

type HarfBuzzModule = typeof import('harfbuzzjs');

let _hb: HarfBuzzModule | null = null;

async function loadHarfBuzz(): Promise<HarfBuzzModule> {
  // Lazy: attaching host.text costs nothing until a tool actually shapes text, so
  // shells/tools that never outline text pull no WASM.
  if (!_hb) _hb = await import('harfbuzzjs');
  return _hb;
}

// fontUrl → { blob, face, upem, unicodes }. Kept alive so the FinalizationRegistry
// doesn't destroy them early. One face per URL; a VARIABLE face then backs several
// Font instances, one per variation setting (see fontCache).
interface FaceEntry {
  blob: HbBlob;
  face: HbFace;
  upem: number;
  /** Codepoints this face has a glyph for (its cmap), read once and cached. */
  unicodes: Set<number>;
}

interface FontEntry {
  font: HbFont;
  upem: number;
  unicodes: Set<number>;
  /** Draws only what the faces before it cannot (TextToPathOpts.fallbackFonts `fill`). */
  fill?: boolean;
}

const faceCache = new Map<string, FaceEntry>();
const fontCache = new Map<string, FontEntry>();
const glyphCache = createGlyphCache();
const pendingFaces = new Map<string, Promise<FaceEntry>>();
const pendingFonts = new Map<string, Promise<FontEntry>>();

/**
 * Resolve a font URL to its bytes on disk (the Node analogue of the web module's
 * `fetch(fontUrl)`). Handles the forms a tool/hook actually produces:
 *   • `data:` URI            → decoded inline bytes
 *   • `http(s)://`           → global fetch (Node ≥18)
 *   • `file://`              → the pointed-at file
 *   • rooted `/tools/…`, `/catalog/…` → the content resolver, which knows where the
 *     packs are (neither is a directory under the repo root)
 *   • rooted `/fonts/…` → disk under the root, falling back to the web shell's public
 *     dir, where the platform faces live
 *   • bare relative          → resolved under the repo root
 */
async function loadFontBytes(fontUrl: string, repoRoot: string): Promise<Uint8Array> {
  if (fontUrl.startsWith('data:')) {
    const comma = fontUrl.indexOf(',');
    if (comma === -1) throw new Error(`host.text (node): malformed data: font URL`);
    const meta = fontUrl.slice(5, comma);
    const data = fontUrl.slice(comma + 1);
    const buf = /;base64/i.test(meta) ? Buffer.from(data, 'base64') : Buffer.from(decodeURIComponent(data), 'binary');
    return new Uint8Array(buf);
  }
  if (/^https?:\/\//i.test(fontUrl)) {
    const r = await fetch(fontUrl);
    if (!r.ok) throw new Error(`host.text (node): font fetch failed (${r.status}) ${fontUrl}`);
    return new Uint8Array(await r.arrayBuffer());
  }
  let filePath: string;
  if (fontUrl.startsWith('file://')) {
    filePath = fileURLToPath(fontUrl);
  } else if (fontUrl.startsWith('/')) {
    const roots = rootsFor(repoRoot);
    filePath = (roots ? contentUrlFile(fontUrl, roots) : null) ?? join(repoRoot, fontUrl.slice(1));
    if (!existsSync(filePath) && fontUrl.startsWith('/fonts/')) {
      filePath = join(repoRoot, 'shells', 'web', 'public', fontUrl.slice(1));
    }
  } else {
    filePath = join(repoRoot, fontUrl);
  }
  return new Uint8Array(await readFile(filePath));
}

async function loadFace(fontUrl: string, repoRoot: string): Promise<FaceEntry> {
  const key = JSON.stringify([repoRoot, fontUrl]);
  if (faceCache.has(key)) return faceCache.get(key)!;
  const pending = pendingFaces.get(key);
  if (pending) return pending;
  const load = readFace(fontUrl, repoRoot, key);
  pendingFaces.set(key, load);
  try { return await load; } finally { pendingFaces.delete(key); }
}

async function readFace(fontUrl: string, repoRoot: string, key: string): Promise<FaceEntry> {
  const hb = await loadHarfBuzz();

  let buf = await loadFontBytes(fontUrl, repoRoot);
  // woff2 is not sfnt: HarfBuzz reads it as .notdef for every glyph, a silently blank
  // export. The fallback fonts (community/fallback-fonts) ship as woff2, so decode it
  // here with the same pinned decoder, and the same checks, the web shell uses.
  if (buf.length >= 4 && buf[0] === 0x77 && buf[1] === 0x4f && buf[2] === 0x46 && buf[3] === 0x32) {
    buf = await (await import('./woff2.ts')).decodeWoff2(buf, { runner: nodeWoff2Runner });
  }
  const blob = new hb.Blob(buf as unknown as ArrayBuffer);
  const face = new hb.Face(blob);
  const entry = { blob, face, upem: face.upem, unicodes: new Set(face.collectUnicodes()) };
  faceCache.set(key, entry);
  return entry;
}

/**
 * A shaped-ready Font for `fontUrl` at the given variation instance. Distinct variation
 * settings get their own cached Font over the SHARED face (hb_font_set_variations is
 * per-font state). Unparseable axis strings are dropped, not thrown.
 */
async function loadFont(fontUrl: string, repoRoot: string, variations?: string[]): Promise<FontEntry> {
  const vars = Array.isArray(variations) ? variations.filter(v => typeof v === 'string') : [];
  const key = JSON.stringify([repoRoot, fontUrl, vars]);
  if (fontCache.has(key)) return fontCache.get(key)!;
  const pending = pendingFonts.get(key);
  if (pending) return pending;
  const load = readFont(fontUrl, repoRoot, vars, key);
  pendingFonts.set(key, load);
  try { return await load; } finally { pendingFonts.delete(key); }
}

async function readFont(fontUrl: string, repoRoot: string, vars: string[], key: string): Promise<FontEntry> {
  const { face, upem, unicodes } = await loadFace(fontUrl, repoRoot);
  const hb = _hb!;
  const font = new hb.Font(face);
  if (vars.length) {
    const parsed = vars.map(v => hb.Variation.fromString(v)).filter(Boolean);
    if (parsed.length) font.setVariations(parsed as NonNullable<ReturnType<typeof hb.Variation.fromString>>[]);
  }
  const entry = { font, upem, unicodes };
  fontCache.set(key, entry);
  return entry;
}

/** Internal drawing facts from the same cached font instance that outlines text. */
export async function nodeStrikeMetrics(fontUrl: string, variations: string[] | undefined, repoRoot: string): Promise<StrikeMetrics | null> {
  try {
    const { font, upem } = await loadFont(fontUrl, repoRoot, variations);
    const hb = await loadHarfBuzz();
    return strikeMetricsFact(upem, font.getMetricPosition(hb.MetricsTag.HORIZONTAL_ASCENDER));
  } catch { return null; }
}

/**
 * Split `text` into maximal runs one face in `chain` can draw (browser-style fallback):
 * keep the current face while it covers the character, else the first face that does.
 * A character no face covers stays with the current face, shaping .notdef, counted so
 * a caller can prefer its own fallback. Whitespace never forces a face change.
 */
function segmentByFace(text: string, chain: FontEntry[]): Array<{ text: string; face: number }> {
  const segs: Array<{ text: string; face: number }> = [];
  let cur = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (!/\s/.test(ch) && !chain[cur]!.unicodes.has(cp)) {
      const next = chain.findIndex(f => f.unicodes.has(cp));
      if (next !== -1) cur = next;
    }
    const last = segs[segs.length - 1];
    if (last && last.face === cur) last.text += ch;
    else segs.push({ text: ch, face: cur });
  }
  return segs;
}

function fmt(n: number): number {
  return Math.round(n * 100) / 100;
}

// ── Family → font file (host.text.fontUrl, v1.60) ────────────────────────────
// The headless registry: the SAME disk locations loadFontBytes already reads,
// the active catalog's static sfnts and the web shell's public fonts dir (where
// the platform faces live: SUSE upright + italic as of 2026-08-10, and Outfit,
// which is no longer the default but stays resolvable). Filenames follow the
// FamilyName-FaceName convention (`SUSE-SemiBold.ttf`, `SUSEMono-BoldItalic.ttf`)
// with variable faces carrying an axis suffix (`SUSE[wght].ttf`,
// `SUSE-Italic[wght].ttf`); woff2 siblings are skipped, since each has an sfnt twin
// in the same folder. Scanned once per repo root, catalog dir first, so a brand's own
// statics still shadow the shell's variable face.

/** The content roots for a given root, or undefined where none resolve (a
 *  content-free install still shapes text: the platform faces under the web shell
 *  are enough on their own). */
function rootsFor(root: string): ReturnType<typeof contentRoots> | undefined {
  try { return contentRoots({ root }); } catch { return undefined; }
}

/** Absolute dir + url prefix, catalog first so a brand's own statics shadow the
 *  shell's variable face. The catalog's path comes from the resolver; the web shell's
 *  public fonts dir is a plain path in the tree. */
function fontDirs(root: string): Array<{ abs: string; url: string }> {
  const roots = rootsFor(root);
  const dirs: Array<{ abs: string; url: string }> = [];
  if (roots) dirs.push({ abs: catalogFile('fonts/ttf', roots), url: '/catalog/fonts/ttf/' });
  dirs.push({ abs: join(root, 'shells', 'web', 'public', 'fonts'), url: '/fonts/' });
  return dirs;
}

const WEIGHT_NAMES: Record<string, number> = {
  thin: 100, hairline: 100, extralight: 200, ultralight: 200, light: 300,
  regular: 400, normal: 400, book: 400, medium: 500, semibold: 600, demibold: 600,
  bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900,
};

interface DiskFace {
  url: string;
  family: string;   // normalised: lowercase, no spaces/hyphens ('SUSE Mono' ≡ 'SUSEMono')
  weight: number;   // static face weight; meaningless when variable
  italic: boolean;
  variable: boolean;
}

const normFamily = (s: string): string => s.toLowerCase().replace(/[\s_-]+/g, '');

/** Parse a font file stem into family/weight/italic. An unrecognised face token
 *  folds into the family (`Space-Grotesk` stays one family, weight 400). */
function parseFontStem(stem: string): Omit<DiskFace, 'url'> {
  const ax = stem.indexOf('[');
  const variable = ax !== -1;
  let base = (variable ? stem.slice(0, ax) : stem).replace(/[-_\s]+$/, '');
  let weight = 400;
  let italic = false;
  const dash = base.lastIndexOf('-');
  if (dash !== -1) {
    const face = base.slice(dash + 1).toLowerCase();
    const stemWeight = face.replace(/italic$/, '');
    if (face === 'italic' || stemWeight in WEIGHT_NAMES) {
      italic = face.endsWith('italic');
      if (stemWeight in WEIGHT_NAMES) weight = WEIGHT_NAMES[stemWeight]!;
      base = base.slice(0, dash);
    }
  }
  return { family: normFamily(base), weight, italic, variable };
}

/** repoRoot → scanned faces (memoised for the life of the process). */
const diskFaceCache = new Map<string, Promise<DiskFace[]>>();

function scanDiskFaces(repoRoot: string): Promise<DiskFace[]> {
  let cached = diskFaceCache.get(repoRoot);
  if (!cached) {
    cached = (async () => {
      const faces: DiskFace[] = [];
      for (const dir of fontDirs(repoRoot)) {
        const abs = dir.abs;
        if (!existsSync(abs)) continue; // an unmounted pack, or a shell with no public fonts
        let names: string[];
        try { names = await readdir(abs); } catch { continue; }
        for (const name of names) {
          const m = name.match(/^(.+)\.(ttf|otf)$/i);
          if (!m) continue; // sfnt only - woff2 is headlessly unreadable
          faces.push({ url: dir.url + name, ...parseFontStem(m[1]!) });
        }
      }
      return faces;
    })();
    diskFaceCache.set(repoRoot, cached);
  }
  return cached;
}

/**
 * Transform a glyph path string from HarfBuzz font units (Y-up, origin at the glyph's
 * pen+offset position) to SVG pixels (Y-down, baseline at y=0).
 */
function transformPath(pathStr: string, offsetX: number, offsetY: number, scale: number): string {
  return pathStr.replace(/([MLCQZ])([^MLCQZ]*)/g, (_: string, cmd: string, args: string) => {
    if (cmd === 'Z') return 'Z';
    const nums = args.match(/-?\d*\.?\d+(?:[eE][+-]?\d+)?/g);
    if (!nums) return cmd;
    const out: string[] = [];
    for (let i = 0; i + 1 < nums.length; i += 2) {
      out.push(
        `${fmt((+nums[i]! + offsetX) * scale)},${fmt(-(+nums[i + 1]! + offsetY) * scale)}`,
      );
    }
    return cmd + out.join(' ');
  });
}

/**
 * Build a Node host.text bound to `repoRoot` (used to resolve rooted font paths on
 * disk). The shaping is identical to the web module; the caches are module-level so a
 * long-lived TUI process reuses shaped faces across renders.
 */
/**
 * Order accumulated per-cluster pieces into the `TextPathCluster[]` contract (plans/175
 * WP-D) - a verbatim mirror of the web bridge's `clustersFrom` (shells/web/src/bridge/
 * text.ts), like every other function in this port.
 */
function clustersFrom(
  pieces: Map<number, { d: string; x: number; advance: number }>, textLength: number,
): TextPathCluster[] {
  const r2 = (n: number): number => Math.round(n * 100) / 100;
  const starts = [...pieces.keys()].sort((a, b) => a - b);
  return starts.map((start, i) => {
    const p = pieces.get(start)!;
    return { start, end: i + 1 < starts.length ? starts[i + 1]! : textLength, d: p.d, x: r2(p.x), advance: r2(p.advance) };
  });
}

export function createNodeTextAPI({ repoRoot, assets, parseXml }: { repoRoot: string; assets?: AssetsAPI; parseXml?: (source: string) => Document }): TextAPI {
  let table: ReturnType<typeof readNodeFontTable> | undefined;
  // Every WOFF2 decode in this process, including page-text's and text-fonts', gets a
  // worker thread with its own decoder instance.
  useNodeWoff2Runner();
  const composition = createTextCompositionAPI(async font => {
    if(font.source.kind==='embedded')return base64ToBytes(font.source.base64);
    if (font.source.kind === 'bundled') return loadFontBytes(font.source.path, repoRoot);
    if (!assets?.bytes) throw new Error('This host cannot read the pinned text font asset.');
    return assets.bytes(await assets.get(font.source.id));
  }, parseXml);
  return {
    ...composition,
    async characters(fontUrl) { return [...(await loadFace(fontUrl, repoRoot)).unicodes].sort((a, b) => a - b); },
    async toPath({ text, fontUrl, fontSize, features, letterSpacing = 0, variations, fallbackFonts, clusters: wantClusters, preserveWhitespaceAdvance = false, direction }) {
      if (!text || (!preserveWhitespaceAdvance && !text.trim())) {
        return { d: '', advanceWidth: 0, bbox: null, notdef: 0, ...(wantClusters ? { clusters: [] } : {}) };
      }

      const chain: FontEntry[] = [
        await loadFont(fontUrl, repoRoot, variations),
        ...await Promise.all((fallbackFonts ?? []).map(async f => (f.fill ? { ...await loadFont(f.fontUrl, repoRoot, f.variations), fill: true } : loadFont(f.fontUrl, repoRoot, f.variations)))),
      ];
      // As the web shell: a fill face splits by cluster, a chain without one as before.
      const split = chain.some(f => f.fill) ? (part: string) => fillSegments(part, chain) : (part: string) => segmentByFace(part, chain);
      const hb = _hb!;

      const feats = Array.isArray(features)
        ? features.map((f) => hb.Feature.fromString(f)).filter(Boolean)
        : [];

      let penPx = 0;
      let d = '';
      let notdef = 0;
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      const pieces = wantClusters ? new Map<number, { d: string; x: number; advance: number }>() : null;

      const usedFaces = new Set<number>();
      for (const seg of shapingSegments(text, direction, split)) {
        if (seg.text.trim()) usedFaces.add(seg.face);
        const { font, upem } = chain[seg.face]!;
        const scale = fontSize / upem;
        const lsUnits = Number.isFinite(letterSpacing) && letterSpacing ? letterSpacing / scale : 0;
        const originUnits = penPx / scale;

        const buf = new hb.Buffer();
        buf.addText(seg.text);
        if (seg.script) { buf.setDirection(seg.rtl ? hb.Direction.RTL : hb.Direction.LTR); buf.setScript(seg.script); }
        buf.guessSegmentProperties();
        hb.shape(font, buf, feats.length ? (feats as HbFeature[]) : undefined);

        let penX = 0;
        for (const g of buf.getGlyphInfosAndPositions()) {
          const {
            codepoint: glyphId,
            cluster = 0,
            xAdvance = 0,
            xOffset  = 0,
            yOffset  = 0,
          } = g;

          if (glyphId === 0) notdef++;

          const ox = originUnits + penX + xOffset;
          const oy = yOffset;

          const outline = glyphCache.get(font, glyphId);
          const rawPath = outline.path;
          const glyphD = rawPath ? transformPath(rawPath, ox, oy, scale) : '';
          if (glyphD) d += glyphD;
          if (pieces) {
            const key = seg.start + cluster;
            const piece = pieces.get(key);
            const penPxHere = (originUnits + penX) * scale;
            const advPx = (xAdvance + lsUnits) * scale;
            if (piece) { piece.d += glyphD; piece.advance += advPx; if (penPxHere < piece.x) piece.x = penPxHere; }
            else pieces.set(key, { d: glyphD, x: penPxHere, advance: advPx });
          }

          const ext = outline.extents;
          if (ext && (!preserveWhitespaceAdvance || glyphD)) {
            const bx1 = (ox + ext.xBearing) * scale;
            const bx2 = (ox + ext.xBearing + ext.width) * scale;
            const by1 = -(oy + ext.yBearing) * scale;
            const by2 = -(oy + ext.yBearing + ext.height) * scale;
            if (bx1 < x1) x1 = bx1;
            if (by1 < y1) y1 = by1;
            if (bx2 > x2) x2 = bx2;
            if (by2 > y2) y2 = by2;
          }

          penX += xAdvance + lsUnits;
        }
        penPx += penX * scale;
      }

      return rememberTextFaces({
        d,
        advanceWidth: penPx,
        bbox: x1 !== Infinity ? { x1, y1, x2, y2 } : null,
        notdef,
        ...(pieces ? { clusters: clustersFrom(pieces, text.length) } : {}),
      }, usedFaces);
    },

    /** Warm the font cache without shaping. Call fire-and-forget. */
    async preload(fontUrl) {
      await loadFace(fontUrl, repoRoot);
    },

    /** The font's variable-axis defaults (tag → value), `{}` for a static font. */
    async axisDefaults(fontUrl) {
      const { face } = await loadFace(fontUrl, repoRoot);
      const out: Record<string, number> = {};
      const infos = face.getAxisInfos();
      for (const [tag, info] of Object.entries(infos)) out[tag] = info.default;
      return out;
    },

    /**
     * Resolve a font FAMILY to a font file on disk (v1.60): the headless
     * counterpart of the web registry, over the same locations loadFontBytes
     * reads. A variable face carries the `wght` setting for the requested
     * weight (HarfBuzz clamps to the axis range); a static family narrows to
     * the nearest weight. Italic is strict, mirroring the web registry:
     * outlining an upright face for an italic run would silently un-slant the
     * text. So an italic request with no italic face resolves null, and the
     * caller keeps its fallback.
     */
    async fontUrl(family, opts) {
      if (typeof family !== 'string' || !family.trim()) return null;
      table ??= readNodeFontTable(repoRoot);
      const declared = tableFont(await table, family, opts);
      if (declared !== undefined) return declared;
      const want = normFamily(family);
      const weight = Math.min(900, Math.max(100, Number(opts?.weight) || 400));
      const italic = Boolean(opts?.italic);
      const matches = (await scanDiskFaces(repoRoot)).filter(f => f.family === want && f.italic === italic);
      // No file anywhere: a font row may give a stand-in for the family (plan 376). The
      // result carries the stand-in's family as `standIn`, read with `fontStandInOf`.
      if (!matches.length) return (await scanDiskFaces(repoRoot)).some(f => f.family === want) ? null : tableStandIn(await table, family, opts) ?? null;
      // Faces scan in fontDirs() order, so the first match's dir is the highest-
      // precedence one carrying this family. The catalog's brand faces shadow
      // a same-named platform face. Within that dir a variable face covers
      // every weight and is preferred (as the web registry does).
      const dir = fontDirs(repoRoot).find(d => matches[0]!.url.startsWith(d.url))!;
      const pool = matches.filter(f => f.url.startsWith(dir.url));
      const variable = pool.find(f => f.variable);
      if (variable) return { url: variable.url, variations: [`wght=${weight}`] };
      const nearest = pool.reduce((a, b) =>
        Math.abs(b.weight - weight) < Math.abs(a.weight - weight) ? b : a);
      return { url: nearest.url };
    },
  };
}
