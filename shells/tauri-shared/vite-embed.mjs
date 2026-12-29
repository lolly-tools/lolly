// SPDX-License-Identifier: MPL-2.0
/**
 * Shared embedded-content machinery for the Tauri shells' vite configs
 * (plans/131 WP-A). BOTH shells import from here - the desktop config and the
 * mobile config used to carry hand-kept copies of these plugins, and the copy
 * drifted (the mobile one still had the cpSync dereference bug and no neutral
 * mode). Parent-owned for the same reason bridge-overrides/state-fs.ts is:
 * logic both Tauri shells must agree on lives outside both submodules.
 *
 * What the mode means (each shell picks its own default):
 *   'profile' - embed the active profile's tools + catalog, as materializeInto
 *               writes them.
 *   'neutral' - the community/app-store build: one public SEED profile's
 *               toolset (community plus that brand's tools, resolved by name,
 *               independently of whichever profile is active here) plus a
 *               lean catalog seed. Both the desktop and mobile apps ship
 *               lolly-demo, whose index lists the blank starter as a companion
 *               design system so a new person can switch to it. The seed is
 *               the
 *               generated tool index, the asset index filtered to the entries
 *               whose bytes ride along, and those bytes - plus the tool
 *               gallery previews/ so the gallery paints on first run offline.
 *               No og/, no loops/modules media: brand content arrives from the
 *               instance the user connects (lib/instance.ts) or a loaded
 *               .lolly pack. Also drops any /info narration audio an older
 *               docs build left behind (docs Listen was removed on 2026-10-08).
 *
 * Plain .mjs: it runs inside each shell's own Vite process via a relative
 * import, so it can depend on nothing either shell would have to install. Node
 * built-ins plus ONE relative source import, the parent's content resolver -
 * both Tauri configs already reach across the same way (they import
 * shells/web/vite.config.js, which imports the resolver at top level), and
 * Vite's config bundler resolves the .ts for them.
 */

import {
  copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync,
  rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';

// Where the active profile's tools and catalog are (plan 244): content lives in
// mounted packs, not under a repo-root tools/ or catalog/ directory. This file used
// to copy those two root paths straight into dist and serve them from dev, which
// stopped existing with the view.
import {
  catalogFile, contentRoots, listToolFiles, materializeInto, readToolManifestText,
  toolDirs, toolFile,
} from '../../packages/node-shell/src/content-roots.ts';

// Asset-id prefixes the neutral seed EXCLUDES. An id prefix, not a path glob,
// so a future asset added to an excluded family stays excluded. Everything
// else in the lolly-start asset index ships with its bytes.
const NEUTRAL_EXCLUDED_ASSET_PREFIXES = ['lolly/loops/', 'lolly/modules/', 'lolly/photos/'];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript',
  '.json': 'application/json',
  '.css':  'text/css',
  '.svg':  'image/svg+xml',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
  '.ttf':  'font/ttf',
};

/** Validate a shell's mode choice loudly at config-eval time. */
export function resolveEmbedMode(value, fallback) {
  const mode = value ?? fallback;
  if (!['profile', 'neutral'].includes(mode)) {
    throw new Error(`LOLLY_EMBED_CATALOG must be 'profile' or 'neutral', got '${mode}'`);
  }
  return mode;
}

/** True when packaging the iOS App Store build (direct Tauri iOS build or release frontend wrapper). */
export function isIosAppStoreBuild(env = process.env) {
  return env.LOLLY_RELEASE_PLATFORM === 'ios'
    || env.TAURI_ENV_PLATFORM === 'ios'
    || env.VITE_LOLLY_IOS_APP_STORE === '1';
}

/** Drop unlisted/retired tools from an iOS dist tree and its embedded tool indexes before signing. */
export function pruneIosUnlistedTools(outDir) {
  const unlistedIds = new Set();
  const indexPath = join(outDir, 'catalog/tools/index.json');
  let index = null;
  if (existsSync(indexPath)) {
    index = JSON.parse(readFileSync(indexPath, 'utf8'));
    if (Array.isArray(index?.tools)) {
      for (const entry of index.tools) {
        if (entry?.listed === false && typeof entry.id === 'string') unlistedIds.add(entry.id);
      }
    }
  }
  const toolsDir = join(outDir, 'tools');
  if (existsSync(toolsDir)) {
    for (const entry of readdirSync(toolsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const manifestPath = join(toolsDir, entry.name, 'tool.json');
      if (!existsSync(manifestPath)) continue;
      try {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        if (manifest?.listed === false) unlistedIds.add(entry.name);
      } catch { /* assertDistState / validate-catalog owns malformed JSON checks */ }
    }
  }
  if (!unlistedIds.size) return;
  if (index && Array.isArray(index.tools)) {
    index.tools = index.tools.filter((entry) => entry?.listed !== false && !unlistedIds.has(entry?.id));
    writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
  }
  const slimPath = join(outDir, 'catalog/tools/index.slim.json');
  if (existsSync(slimPath)) {
    const slim = JSON.parse(readFileSync(slimPath, 'utf8'));
    if (Array.isArray(slim?.tools)) {
      slim.tools = slim.tools.filter((entry) => entry?.listed !== false && !unlistedIds.has(entry?.id));
      writeFileSync(slimPath, JSON.stringify(slim) + '\n');
    }
  }
  for (const id of unlistedIds) {
    rmSync(join(toolsDir, id), { recursive: true, force: true });
  }
}

// fs.cpSync's `dereference: true` does NOT resolve nested directory symlinks
// (verified on Node v24.19.0: copying the tools/ symlink farm reproduces the
// links) - which is how earlier dmgs embedded dist/tools/* as ABSOLUTE
// symlinks into this repo, resolvable only on the build machine. Hand-rolled
// walk: statSync/copyFileSync follow links, so every entry lands as real
// bytes. assertDistState backstops it - a symlink anywhere in dist fails the
// build.
function copyTreeDereferenced(src, dest) {
  if (!statSync(src).isDirectory()) {
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
    return;
  }
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src)) {
    if (entry === '.DS_Store') continue;
    copyTreeDereferenced(join(src, entry), join(dest, entry));
  }
}

/** Public brands a neutral build may seed from. Both live in this repository and
 *  are safe to ship in a public binary; a private brand (suse) never is. */
export const SEED_PROFILES = ['lolly-start', 'lolly-demo'];

/** The seed brand's content roots, asked for by NAME rather than taken from
 *  whichever profile is active on this machine: the neutral build is the
 *  community/app-store artifact and must be the same whoever builds it. The
 *  resolver applies the profile's pack order, its exclusions and the overlay
 *  (`extends`) union, so the neutral embed no longer has to refuse an overlay
 *  tool - it composes one the same way dist and the CLI do. */
function neutralRoots(seedProfile = 'lolly-demo') {
  if (!SEED_PROFILES.includes(seedProfile)) {
    throw new Error(`seedProfile must be one of ${SEED_PROFILES.join(', ')}, got '${seedProfile}'`);
  }
  return contentRoots({ profile: seedProfile });
}

/** Write one composed tool into dist/tools/<id>, manifest first so an overlay
 *  ships the stripped form the signer hashed. */
function copyToolTree(id, roots, outDir) {
  const dest = join(outDir, 'tools', id);
  mkdirSync(dest, { recursive: true });
  writeFileSync(join(dest, 'tool.json'), readToolManifestText(id, roots));
  for (const rel of listToolFiles(id, roots)) {
    if (rel === 'tool.json') continue;
    const from = toolFile(id, rel, roots);
    if (!from) continue;
    copyTreeDereferenced(from, join(dest, ...rel.split('/')));
  }
}

/** The neutral catalog seed: the generated tool index, the filtered asset
 *  index, and exactly the bytes the kept entries reference - resolved from
 *  each entry's format urls, no dir-level heuristics, so the seed can never
 *  silently include an excluded family or reference a file it didn't embed. */
function copyNeutralCatalog(roots, outDir) {
  const brandCatalog = catalogFile('.', roots);
  const destCatalog = join(outDir, 'catalog');
  copyTreeDereferenced(join(brandCatalog, 'tools'), join(destCatalog, 'tools'));
  // Gallery thumbnails (~7 MB of rendered previews) ride along so the gallery
  // paints on first run OFFLINE, instead of live-rendering every tile - the
  // wait a fresh install shows. Just previews/ - not the 23 MB of og/ cards or
  // the excluded loops/modules media - so the app-store build stays lean.
  copyTreeDereferenced(join(brandCatalog, 'previews'), join(destCatalog, 'previews'));
  const index = JSON.parse(readFileSync(join(brandCatalog, 'assets/index.json'), 'utf8'));
  const kept = index.assets.filter((a) => !NEUTRAL_EXCLUDED_ASSET_PREFIXES.some((p) => a.id.startsWith(p)));
  mkdirSync(join(destCatalog, 'assets'), { recursive: true });
  writeFileSync(join(destCatalog, 'assets/index.json'), JSON.stringify({ ...index, assets: kept }, null, 2) + '\n');
  for (const asset of kept) {
    for (const fmt of asset.formats ?? []) {
      if (!fmt.url?.startsWith('/catalog/')) continue;
      const rel = fmt.url.slice('/catalog/'.length);
      copyTreeDereferenced(join(brandCatalog, rel), join(destCatalog, rel));
    }
  }
  for (const doc of ['README.md', 'NOTICE.md']) {
    if (existsSync(join(brandCatalog, doc))) copyFileSync(join(brandCatalog, doc), join(destCatalog, doc));
  }
}

/**
 * `/tools/<id>/<rel>` and `/catalog/<rel>` are URL namespaces, not directories: the
 * resolver says which pack answers each one. In dev this middleware answers them
 * against the ACTIVE profile (the neutral mode is a build concern); in production
 * they are written into dist/ so the Tauri WebView can reach them offline.
 */
export function bundleRepoDirs({ outDirDefault, mode, seedProfile, iosAppStore = isIosAppStoreBuild() }) {
  return {
    name: 'bundle-repo-dirs',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0];
        if (!url?.startsWith('/tools/') && !url?.startsWith('/catalog/')) return next();
        const segs = url.split('/').filter(Boolean).map(decodeURIComponent);
        if (segs.some((seg) => seg === '..')) return next();
        const [head, ...rest] = segs;
        let filePath = null;
        try {
          if (head === 'catalog' && rest.length) filePath = catalogFile(rest.join('/'));
          if (head === 'tools' && rest.length > 1) filePath = toolFile(rest[0], rest.slice(1).join('/'));
        } catch { /* no such tool in this profile, or no profile at all */ }
        if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) return next();
        // A manifest is served as the composed text - an overlay's file on disk still
        // declares `extends`, and dev must not be the one surface that shows it.
        const data = (head === 'tools' && rest.length === 2 && rest[1] === 'tool.json')
          ? Buffer.from(readToolManifestText(rest[0]), 'utf8')
          : readFileSync(filePath);
        res.setHeader('Content-Type', MIME[extname(filePath)] ?? 'application/octet-stream');
        res.setHeader('Content-Length', data.byteLength);
        res.end(data);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? outDirDefault;
      if (mode === 'profile') {
        // The one copy the resolver keeps, shared with the web shell's build: a real
        // tools/ + catalog/ tree, because the WebView serves both over HTTP.
        materializeInto(outDir);
      } else {
        // neutral: the seed brand's tool set + its seed catalog, asked for by profile
        // name, so whichever brand is active here does not change the artifact.
        const roots = neutralRoots(seedProfile);
        for (const id of toolDirs(roots).keys()) copyToolTree(id, roots, outDir);
        copyNeutralCatalog(roots, outDir);
        // The docs narration was removed on 2026-10-08, but a public/info built
        // before then can still hold its recordings (~30 MB of .opus) and playlist.
        // Vite copies public/ whole, so prune them before they embed.
        rmSync(join(outDir, 'info/audio'), { recursive: true, force: true });
        rmSync(join(outDir, 'info/audio-index.json'), { force: true });
      }
      if (iosAppStore) pruneIosUnlistedTools(outDir);
    },
  };
}

/**
 * Keep runtime-downloaded assets OUT of the embedded frontend. The on-device
 * ML models under public/models/ (~1 GB, gitignored + staged) are fetched at
 * RUNTIME via the offline download manager, but Vite's publicDir copy pulls
 * the whole public/ tree into dist/, and Tauri embeds all of frontendDist
 * into the binary. Embedding them pushes the crate past linkable size (the
 * desktop build died on exactly this), so prune them back out after the copy:
 * the apps download them on first use, the same as web.
 *
 * The docs' link-preview cards (public/info/og, about 118 MB of PNG that
 * compression cannot shrink) go the same way for a different reason: no page
 * shows one. A docs page names its card only in a meta tag, by absolute URL on
 * the public site, for other sites' link previews. An installed app serves no
 * link previews, so the cards were weight nothing read.
 */
export function pruneEmbeddedDownloads({ outDirDefault, iosAppStore = isIosAppStoreBuild() }) {
  const RUNTIME_FETCHED = ['models'];
  const NEVER_READ_IN_APP = ['info/og'];
  // The guides that offer downloads for other platforms, at their short and full addresses.
  const INSTALLER_PAGES = ['install', 'android', 'mac', 'windows', 'linux'].flatMap(slug => [`${slug}.html`, `${slug}.md`, `start/${slug}.html`, `start/${slug}.md`]);
  const IOS_INSTALLER_DOCS = INSTALLER_PAGES.map(rel => `info/${rel}`);
  return {
    name: 'prune-embedded-downloads',
    writeBundle(options) {
      const outDir = options.dir ?? outDirDefault;
      for (const dir of [...RUNTIME_FETCHED, ...NEVER_READ_IN_APP]) {
        rmSync(resolve(outDir, dir), { recursive: true, force: true });
      }
      if (iosAppStore) {
        for (const rel of IOS_INSTALLER_DOCS) {
          rmSync(resolve(outDir, rel), { force: true });
        }
        const infoDir = resolve(outDir, 'info');
        if (existsSync(infoDir)) {
          for (const entry of readdirSync(infoDir, { withFileTypes: true })) {
            if (!entry.isDirectory()) continue;
            for (const rel of INSTALLER_PAGES) {
              rmSync(join(infoDir, entry.name, rel), { force: true });
            }
          }
        }
      }
    },
  };
}

/** Fail the build unless dist/ is self-contained and shaped as the mode
 *  promises. */
export function assertDistState({ outDirDefault, mode, iosAppStore = isIosAppStoreBuild() }) {
  const findSymlinks = (dir, out = []) => {
    for (const entry of readdirSync(dir)) {
      const p = join(dir, entry);
      const st = lstatSync(p);
      if (st.isSymbolicLink()) out.push(p);
      else if (st.isDirectory()) findSymlinks(p, out);
    }
    return out;
  };
  return {
    name: 'assert-dist-state',
    writeBundle(options) {
      const outDir = options.dir ?? outDirDefault;
      const links = findSymlinks(outDir);
      if (links.length) {
        throw new Error(`dist/ contains ${links.length} symlink(s) - the embed would depend on this machine's paths. First: ${links[0]}`);
      }
      const must = (p, why) => {
        if (!existsSync(join(outDir, p))) throw new Error(`dist/${p} missing - ${why}`);
      };
      const mustNot = (p, why) => {
        if (existsSync(join(outDir, p))) throw new Error(`dist/${p} present - ${why}`);
      };
      must('catalog/tools/index.json', 'the embedded tool index');
      must('tools/qr-code/tool.json', 'community tools embed in every mode');
      must('viz-presets/index.json', 'the bundled MilkDrop artist preset index');
      const presets = JSON.parse(readFileSync(join(outDir, 'viz-presets/index.json'), 'utf8'));
      if (!Array.isArray(presets) || presets.length === 0) {
        throw new Error('dist/viz-presets/index.json must list the bundled MilkDrop artist presets');
      }
      for (const preset of presets) {
        must(`viz-presets/${preset.id}.json`, 'every listed MilkDrop artist preset must embed');
      }
      mustNot('models', 'runtime-downloaded models must never embed (pruneEmbeddedDownloads)');
      mustNot('info/og', 'the docs link-preview cards must never embed (pruneEmbeddedDownloads)');
      if (iosAppStore) {
        for (const slug of ['install', 'android', 'mac', 'windows', 'linux']) {
          for (const rel of [`info/${slug}.html`, `info/start/${slug}.html`]) mustNot(rel, 'external binary installer download page must never embed on iOS');
        }
        const toolIndex = JSON.parse(readFileSync(join(outDir, 'catalog/tools/index.json'), 'utf8'));
        if (Array.isArray(toolIndex?.tools)) {
          const unlistedInIndex = toolIndex.tools.find((t) => t?.listed === false);
          if (unlistedInIndex) {
            throw new Error(`iOS dist catalog/tools/index.json lists unlisted tool ${unlistedInIndex.id}`);
          }
        }
        for (const entry of readdirSync(join(outDir, 'tools'), { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const manifestPath = join(outDir, 'tools', entry.name, 'tool.json');
          if (!existsSync(manifestPath)) continue;
          const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
          if (manifest?.listed === false) {
            throw new Error(`iOS dist/tools/${entry.name} embeds an unlisted tool`);
          }
        }
      }
      if (mode === 'neutral') {
        mustNot('catalog/og', 'the neutral seed carries no og cards');
        mustNot('catalog/assets/lolly/loops', 'excluded asset family (NEUTRAL_EXCLUDED_ASSET_PREFIXES)');
        mustNot('catalog/assets/lolly/modules', 'excluded asset family (NEUTRAL_EXCLUDED_ASSET_PREFIXES)');
        mustNot('catalog/assets/lolly/photos', 'excluded asset family (NEUTRAL_EXCLUDED_ASSET_PREFIXES)');
        mustNot('info/audio', 'the removed docs narration must not embed');
        mustNot('info/audio-index.json', 'the removed docs narration playlist must not embed');
        const index = JSON.parse(readFileSync(join(outDir, 'catalog/assets/index.json'), 'utf8'));
        // The seed brand's own design system is the point of the seed: the tokens
        // asset its index names as `brandTokens`, or for an index that names none,
        // the blank starter's lolly/tokens/brand.
        const head = typeof index.brandTokens === 'string' ? index.brandTokens : 'lolly/tokens/brand';
        const headAsset = index.assets.find((a) => a.id === head);
        if (!headAsset) throw new Error(`neutral seed: the brand tokens asset ${head} is not in the embedded index`);
        // A companion design system must be readable offline: either an embedded
        // asset of this catalog or the starter every build bundles (starter.ts).
        for (const companion of index.companionDesignSystems ?? []) {
          if (companion.tokens === 'lolly/tokens/brand') continue;
          if (!index.assets.some((a) => a.id === companion.tokens)) {
            throw new Error(`neutral seed: companion design system ${companion.tokens} is not in the embedded index`);
          }
        }
        for (const asset of index.assets) {
          for (const fmt of asset.formats ?? []) {
            if (fmt.url?.startsWith('/catalog/') && !existsSync(join(outDir, 'catalog', fmt.url.slice('/catalog/'.length)))) {
              throw new Error(`neutral seed: ${asset.id} references ${fmt.url} but the file was not embedded`);
            }
          }
        }
      }
    },
  };
}

/**
 * Inline the model host into MODELS_BASE at its single source
 * (lib/models-base.ts). Why a transform and not `define`: Vite's top-level
 * `define` is NOT forwarded to the separate WORKER bundles, so the speech
 * workers (which import MODELS_BASE) would keep the same-origin '' default
 * and 404 for /models/ in the apps. Register this for BOTH the main build
 * and the worker build (worker.plugins).
 */
export function injectModelsBase(value) {
  return {
    name: 'inject-models-base',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]lib[\\/]models-base\.ts(\?|$)/.test(id)) return null;
      const out = code.replace("import.meta.env?.VITE_MODELS_BASE", JSON.stringify(value));
      if (out === code) throw new Error('inject-models-base: expected VITE_MODELS_BASE read not found in models-base.ts');
      return { code: out, map: null };
    },
  };
}

/** The three content plugins in the order the write hooks must run. */
export function embedContentPlugins(opts) {
  return [bundleRepoDirs(opts), pruneEmbeddedDownloads(opts), assertDistState(opts)];
}
