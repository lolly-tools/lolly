#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Asset checksum generator.
 *
 * Run as: pnpm run build:catalog  (or directly: node scripts/checksum-assets.ts)
 *
 * Computes an SRI-format SHA-256 (`sha256-<base64>`) for every asset format file
 * referenced in `catalog/assets/index.json`, and writes it (plus the real byte
 * size) back into the index. This is the integrity guarantee promised in
 * docs/authoring-assets.md - without it the `checksum` fields are placeholders.
 *
 * Generation runs at build time; the asset bridge verifies fresh downloads
 * against these checksums before caching. CI also recomputes them, so a stale
 * checksum fails the build before publication. The signed catalog envelope
 * binds the asset index that supplies each checksum.
 *
 * It also stamps each asset's `added` date from the committed map minted by
 * `scripts/gen-asset-added-dates.ts` - maintained exactly like the checksums
 * below, so the index never has to be hand-edited for it.
 *
 * SHARED ASSET ROOTS get the same treatment. A root listed in a profile's `assets`
 * (community/emoji-packs) holds its own index.json, its entries are appended to every
 * mounted brand's index at read time and their urls are /catalog/packs/<root>/<file>,
 * which `catalogFile` resolves, so the loop below is the same one. Those files are
 * shared, so a per-brand build must not rewrite them once per brand: `--shared-only`
 * does the roots and nothing else, `--skip-shared` does the brand and nothing else,
 * and build-catalog-all.ts uses the pair to touch each file once.
 *
 * It also labels each raster format file with its `depth` (bits per channel),
 * sniffed from the container header - see `depthForFormat` below and
 * plans/61-deeprichpixels.md section 10 item 6. Depth follows provenance: the label is a
 * SNIFF of the shipped bytes, never an assertion, and absent always means
 * "unknown", never "8".
 */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
// The ingest path's bounded bit-depth header sniff, reused verbatim so a catalog
// label and a user upload can never disagree about the same bytes. The module is
// DOM-free at import time (its DOM work lives inside sampleImageFile), and
// scripts already import across this boundary - validate-catalog.ts pulls in
// shells/web/src/palette.ts, tests/fuzz/targets.ts fuzzes this very function.
import { depthHint } from '../shells/web/src/lib/image-sample.ts';
import { allAssetRoots, catalogFile, readStoredFile } from '../packages/node-shell/src/content-roots.ts';
import { repoRoot } from '../packages/node-shell/src/repo-root.ts';
import { applyProfileArg } from './lib/profile-arg.ts';

// `--profile=<name>` pins the content profile for this process, so a per-brand loop
// can run this script once per profile without switching anything shared.
applyProfileArg();

const ROOT = repoRoot();
const INDEX_PATH = catalogFile('assets/index.json');

// Asset id → the date its primary file was first added (YYYY-MM-DD), minted by
// scripts/gen-asset-added-dates.ts from the packs' git history and COMMITTED -
// this script never asks git itself, so the index regenerates byte-identically on
// shallow CI checkouts (the validate-catalog drift gate). Feeds the catalog
// details modal's "Added" line, the asset twin of the tool info dialog's.
export const ADDED_DATES: Record<string, string> = (() => {
  const p = join(ROOT, 'scripts/data/asset-added-dates.json');
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return {}; }
})();

/** One format entry (mutated in place with the freshly-computed checksum + size). */
interface AssetFormat {
  url: string;
  checksum?: string;
  size?: number;
  depth?: number;
}

/** One asset row from the catalog index. */
interface Asset {
  id: string;
  type?: string;
  added?: string;
  formats?: AssetFormat[];
  locales?: Record<string, AssetFormat[]>;
  meta?: { skill?: { files?: Array<{ url: string; checksum: string; size: number }> } };
}

/** Structure of catalog/assets/index.json (only the fields this script touches). */
interface AssetIndex {
  assets: Asset[];
}

/** Resolved disk path for a catalog URL like "/catalog/assets/...", inside the
 *  active profile's catalog root (plan 244: no more repo-root tools/+catalog/
 *  views, so this maps the URL namespace onto catalogFile instead of ROOT). */
export function localPathForUrl(url: string): string {
  const rel = url.replace(/^\//, '').replace(/^catalog\//, '');
  return catalogFile(rel);
}

/** SRI SHA-256 for a file's bytes, or null if the file is missing. The bytes come
 *  back too, so a caller needing to look at them (the depth sniff) reads once. */
export function sriForFile(absPath: string): { checksum: string; size: number; bytes: Uint8Array } | null {
  // A file kept gzipped as <file>.gz is hashed and measured as the file it stores.
  const buf = readStoredFile(absPath);
  if (!buf) return null;
  const digest = createHash('sha256').update(buf).digest('base64');
  return { checksum: `sha256-${digest}`, size: buf.length, bytes: buf };
}

/**
 * Bits per channel for ONE format file, or null when the answer isn't known
 * cheaply and honestly.
 *
 * The gate is deliberately narrow, because the governing principle of
 * plans/61-deeprichpixels.md is "never emit bits the pipeline did not produce" - 
 * and a label is an emission too:
 *   - only `type: 'raster'`, `model` and `lut` assets are asked at all: a raster
 *     IS the image, and a model (3-D GLB) or lut (.cube) carries a rendered PNG
 *     POSTER whose bytes are a real raster with a real depth. An SVG has no
 *     channels; a video/lottie/font/palette depth would be a category error,
 *   - only a container whose header STATES the depth answers (png/tiff/jpeg/
 *     webp). heic/avif are recognised by `depthHint` but bury depth in codec
 *     config boxes, so they stay null rather than being guessed at 8,
 *   - anything malformed, truncated or unrecognised is null.
 *
 * The single source of truth for the parsing is the ingest sniff (`depthHint`),
 * so a catalog label and the upload-time label of the same bytes agree by
 * construction. Shared with validate-catalog.ts, which re-sniffs and compares - 
 * that is the drift guard, and it only works because both call THIS function.
 */
export async function depthForFormat(assetType: string | undefined, bytes: Uint8Array): Promise<number | null> {
  if (assetType !== 'raster' && assetType !== 'model' && assetType !== 'lut') return null;
  const hint = await depthHint(bytes);
  return hint.bitsPerChannel;
}

async function stamp(indexPath: string, label: string): Promise<void> {
  const index = JSON.parse(readFileSync(indexPath, 'utf8')) as AssetIndex;
  let updated = 0;
  let labelled = 0;
  const missing: string[] = [];

  for (const asset of index.assets) {
    // When this asset was first added to its pack (see ADDED_DATES above). An
    // asset the map does not cover LOSES the field rather than keeping a stale
    // date, the same rule `depth` follows below.
    const added = ADDED_DATES[asset.id];
    if (asset.added !== added) updated++;
    if (added) asset.added = added;
    else delete asset.added;
    // Base formats + any locale-specific format variants.
    const formatLists = [asset.formats, ...Object.values(asset.locales ?? {})];
    for (const formats of formatLists) {
      for (const fmt of formats ?? []) {
        const absPath = localPathForUrl(fmt.url);
        const sri = sriForFile(absPath);
        if (!sri) { missing.push(`${asset.id} → ${fmt.url}  (resolved: ${absPath})`); continue; }
        const depth = await depthForFormat(asset.type, sri.bytes);
        if (fmt.checksum !== sri.checksum || fmt.size !== sri.size || fmt.depth !== (depth ?? undefined)) updated++;
        fmt.checksum = sri.checksum;
        fmt.size = sri.size;
        // Absent means unknown. An asset that stops being sniffable (retyped,
        // re-encoded to heic) must LOSE its label, not keep a stale one.
        if (depth == null) delete fmt.depth;
        else { fmt.depth = depth; labelled++; }
      }
    }
    // A brand skill's reference files (plan 323) are checked exactly like formats.
    const skillFiles = asset.type === 'skill' ? asset.meta?.skill?.files : undefined;
    for (const file of skillFiles ?? []) {
      const absPath = localPathForUrl(file.url);
      const sri = sriForFile(absPath);
      if (!sri) { missing.push(`${asset.id} → ${file.url}  (resolved: ${absPath})`); continue; }
      if (file.checksum !== sri.checksum || file.size !== sri.size) updated++;
      file.checksum = sri.checksum;
      file.size = sri.size;
    }
  }

  if (missing.length) {
    console.error(`✗ ${missing.length} asset file(s) missing on disk:`);
    for (const m of missing) console.error(`  ${m}`);
    process.exit(1);
  }

  writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
  console.log(`✓ Checksummed ${index.assets.length} ${label} assets (${updated} entr${updated === 1 ? 'y' : 'ies'} changed, ${labelled} depth-labelled)`);
}

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  const sharedOnly = args.includes('--shared-only');
  if (!sharedOnly) await stamp(INDEX_PATH, 'brand');
  if (args.includes('--skip-shared')) return;
  // Shared roots are keyed by directory, so the same root listed by two profiles is
  // stamped once. Their urls resolve through catalogFile like any other.
  for (const shared of allAssetRoots()) {
    const indexPath = join(shared.dir, 'index.json');
    if (existsSync(indexPath)) await stamp(indexPath, `shared "${shared.name}"`);
  }
}

// Only rewrite the index when run directly (`node scripts/checksum-assets.ts`).
// validate-catalog.ts imports `depthForFormat` from this module to share the one
// sniff, and must NOT trigger a write as a side effect of the import - the same
// pattern build-catalog-index.ts uses for `entryFromManifest`.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await run();
