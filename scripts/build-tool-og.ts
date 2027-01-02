#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Per-tool Open Graph (social share) generator.
 *
 * Run as part of `build:web` (after build:info, before the vite build), or directly:
 *   node scripts/build-tool-og.ts
 *
 * Why this exists: the web shell routes tools by URL *fragment* (#/tool/<id>), which
 * social crawlers (Slack, X, LinkedIn, iMessage, Facebook, Discord) never send to the
 * server and never execute JS for. So every shared tool link previewed as the one
 * generic og.png. This generates, per tool, a crawler-visible landing stub - the exact
 * static file shells/web/public/t/<id>.html - whose <head> carries that tool's own
 * title, description and 1200×630 share image. A human visitor's browser then runs the
 * stub's inline redirect into the SPA at /#/tool/<id> (carrying any shared ?params);
 * crawlers ignore the script and read the tags.
 *
 * Share image, in priority order:
 *   1. Author override - tools/<id>/og.{png,jpg,jpeg,webp} (committed, raster). Lets a
 *      tool ship its own preferred art; it WINS over the generated default.
 *   2. Generated default - a gallery-tile card (tool icon + name + description + a
 *      framed preview of the tool's own output; Opal's own tool card instead for a pack
 *      whose tokens select Opal's designs, docs/og-opal.ts), laid out by docs/og-image.ts and
 *      rasterised through OUR OWN render path (Chromium via Playwright - see
 *      scripts/lib/rasterize-svg-browser.ts), NOT a second SVG interpreter like resvg.
 *      One render path means a card is shaped the way the app paints the tool, and a
 *      brand illustration can't drift to a black-bodied Geeko the way resvg did. Cards
 *      land at catalog/og/<id>.png, are COMMITTED (like catalog/previews) and served at
 *      /catalog/og/<id>.png. The browser isn't available on the Vercel build, so - as
 *      before - build:web / dev:web refresh the cards LOCALLY and the git deploy ships
 *      those bytes; a browser-less build leaves them untouched (never wiped) and the
 *      stubs still point at them.
 *   3. Fallback - the generic /og.png only when a tool has no committed card at all.
 *
 * Serving: this deploy's catch-all rewrite (/(.*) → /index.html, no cleanUrls) serves
 * ONLY exact static file paths - extensionless/directory paths fall through to the SPA
 * shell (verified against lolly.tools). So the stub is a flat file at /t/<id>.html, and
 * vercel.json + .vercel/output/config.json rewrite the clean /t/<id> share URL onto it
 * (a scoped rule before the SPA catch-all). The Share button emits /t/<id>
 * (shells/web/src/views/tool.js, shareUrlFromParts); parseRoute (shells/web/src/main.js)
 * also redirects /t/<id> for a human who lands without the rewrite (dev, or a
 * fall-through) so routing degrades gracefully even if only crawler OG is affected.
 *
 * Source of truth is the committed catalog/tools/index.json - it already carries each
 * tool's name, description and inlined icon SVG, so this needs no manifest walk and
 * works on a plain git deploy. Output dirs are git-ignored and rebuilt each run,
 * mirroring the /info OG images. The share card is rasterised through Chromium
 * (Playwright, a build-time-only devDep): if the browser is missing, stubs still emit
 * but point at the committed cards / og.png.
 */

import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromeFingerprint, createToolCardRenderer, loadBrandChrome } from '../docs/og-image.ts';
import { createSvgRasterizer, type SvgRasterizer } from './lib/rasterize-svg-browser.ts';
import { stampBitmapStable } from './lib/stamp-media.ts';
import { catalogFile, toolFile } from '@lolly-tools/node-shell/content-roots';
import { applyProfileArg } from './lib/profile-arg.ts';
import { DEFAULT_SITE_URL, siteUrl } from './lib/site-url.ts';

// Catalog index entries are dynamic JSON; only the fields this script reads are typed.
interface ToolEntry {
  id?: string;
  name?: string;
  description?: string;
  category?: string;
  formats?: string[];
  icon?: string;
  preview?: string;
}

// `--profile=<name>` pins the content profile for this process, so a per-brand loop
// can run this script once per profile without switching anything shared.
applyProfileArg();

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// The origin link previews point at: lolly.tools, or LOLLY_SITE_URL for an instance
// that serves its own shell build (scripts/lib/site-url.ts).
const SITE_URL = siteUrl();

// Author override: a tool may ship its own preferred share image as
// tools/<id>/og.{png,jpg,jpeg,webp} (committed, served at /tools/<id>/og.<ext>).
// When present it WINS over the generated default - authors force their own art.
// Raster only: crawlers don't take SVG, and an SVG would need resvg at serve time.
const AUTHOR_EXTS = ['png', 'jpg', 'jpeg', 'webp'];
function authorOgImage(id: string): string | null {
  for (const ext of AUTHOR_EXTS) {
    if (toolFile(id, `og.${ext}`)) {
      return `${SITE_URL}/tools/${id}/og.${ext}`;
    }
  }
  return null;
}

const PUBLIC  = resolve(ROOT, 'shells/web/public');
// Flat files, NOT <id>/index.html: this deploy's catch-all rewrite (/(.*) →
// /index.html, no cleanUrls) serves ONLY exact static file paths - a directory or
// extensionless path falls through to the SPA shell (verified against the live
// site). So the stub is the exact file /t/<id>.html; vercel.json rewrites the clean
// /t/<id> share URL onto it. See the og: comment block at the top of this file.
const STUB_DIR = resolve(PUBLIC, 't');         // → /t/<id>.html        (exact static file)
// Generated default cards are COMMITTED here (served /catalog/og/<id>.png), mirroring
// the committed catalog/previews - so a git deploy ships them even though the render
// browser (Playwright/Chromium) isn't installed on the Vercel build. Locally, where the
// browser is available, build:web refreshes these; commit the changes like previews.
const OG_DIR   = catalogFile('og');  // → /catalog/og/<id>.png (committed)
// Input-hash gate: a card is re-rendered only when its render inputs change. The render
// and the Imprint are deterministic, but the C2PA stamp is not (its time, key and
// signature are new each time), so an ungated build churned ~21MB of PNGs every push.
// Two guards now: stampBitmapStable keeps the committed bytes when a re-render gives the
// same picture, and this gate skips the render altogether. We persist, per tool id,
// a sha256 over the exact fields passed to renderer.render(), the brand chrome's
// fingerprint (chromeFingerprint: colours, brand logo and Lolly mark) and OG_RENDER_VERSION,
// in a COMMITTED sidecar manifest (OG_DIR/.og-sigs.json). A card whose stored sig matches
// AND whose file already exists is skipped. BUMP OG_RENDER_VERSION after any change to the
// card template / stamp (docs/og-image.ts, stamp-media.ts) - otherwise unchanged inputs
// keep their old cards. `loldev og` (no --preserve) still forces a full re-render.
const OG_RENDER_VERSION = 2;
const SIGS_FILE = resolve(OG_DIR, '.og-sigs.json');
const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');
// --preserve (or LOLLY_PRESERVE=1, which loldev sets so the flag survives the npm chain):
// keep an already-committed card and skip re-rendering it. Default overwrites every card.
const PRESERVE = process.argv.includes('--preserve') || process.env.LOLLY_PRESERVE === '1';
const FALLBACK_IMG = `${SITE_URL}/og.png`;
const FALLBACK_DESC = 'Generate on-brand assets from simple inputs. Works offline.';

const esc = (s: unknown): string => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// id is a validated slug ([a-z0-9-]); safe to embed raw in JS strings / attributes.
// `sized` declares the 1200×630 dimensions - true for our generated card and the
// og.png fallback (both 1200×630), false for an author override of unknown size.
function stubHtml(
  { id, name, description, category, formats, image, sized }:
  { id: string; name: string; description?: string; category?: string; formats?: string[]; image: string; sized: boolean },
): string {
  const title = `${name} - Lolly`;
  const url   = `${SITE_URL}/t/${id}`;
  const canonical = `${DEFAULT_SITE_URL}/t/${id}`;
  const robots = SITE_URL === DEFAULT_SITE_URL ? '' : '\n<meta name="robots" content="noindex, nofollow" />';
  const desc  = description || FALLBACK_DESC;
  const dims  = sized
    ? `\n<meta property="og:image:width" content="1200" />\n<meta property="og:image:height" content="630" />`
    : '';
  const fmtList = Array.isArray(formats) ? formats.filter((f): f is string => typeof f === 'string' && f.length > 0) : [];
  const imageNode: Record<string, unknown> = {
    '@type': 'ImageObject',
    '@id': `${canonical}#preview`,
    url: image,
    caption: `${name} preview card`,
    ...(sized ? { width: 1200, height: 630 } : {}),
  };
  const appNode: Record<string, unknown> = {
    '@type': 'WebApplication',
    '@id': `${canonical}#tool`,
    name,
    url: canonical,
    description: desc,
    applicationCategory: category === 'developer' ? 'DeveloperApplication' : 'DesignApplication',
    operatingSystem: 'Web, Windows, macOS, Linux, iOS, Android',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    image: { '@id': `${canonical}#preview` },
    isPartOf: { '@id': `${DEFAULT_SITE_URL}/#software` },
    publisher: { '@id': `${DEFAULT_SITE_URL}/#organization` },
    ...(fmtList.length ? { featureList: fmtList.map((f) => `${f.toUpperCase()} export`) } : {}),
  };
  const ldJson = JSON.stringify({ '@context': 'https://schema.org', '@graph': [appNode, imageNode] })
    .replace(/</g, '\\u003c');
  const formatLine = fmtList.length
    ? `\n  <p>Export formats: ${esc(fmtList.map((f) => f.toUpperCase()).join(', '))}</p>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<link rel="canonical" href="${esc(canonical)}" />${robots}
<meta name="theme-color" content="#033633" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Lolly" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:image" content="${esc(image)}" />${dims}
<meta property="og:image:alt" content="${esc(name)} - a Lolly tool" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(desc)}" />
<meta name="twitter:image" content="${esc(image)}" />
<link rel="icon" href="/favicon.ico" sizes="any" />
<script type="application/ld+json">${ldJson}</script>
<script>
  // A human who followed a shared link lands here → boot the app at the tool route,
  // carrying any shared params. Crawlers don't run this; they just read the tags above.
  try {
    var type = performance.getEntriesByType('navigation')[0]?.type;
    if (type === 'reload' || type === 'back_forward') {
      sessionStorage.setItem('lolly:tool-reload', JSON.stringify({ toolId: '${id}', type: type,
        address: location.pathname + location.search, at: Date.now() }));
    } else sessionStorage.removeItem('lolly:tool-reload');
  } catch (_) {}
  location.replace('/#/tool/${id}' + location.search);
</script>
</head>
<body>
<main style="font-family:system-ui,-apple-system,sans-serif;max-width:44rem;padding:2rem;color:#1c4a2e">
  <h1>${esc(name)}</h1>
  <p>${esc(desc)}</p>${formatLine}
  <p>CLI: <code>lolly ${id} --help</code></p>
  <p>Opening ${esc(name)} in Lolly… <a href="/#/tool/${id}">Continue</a></p>
</main>
</body>
</html>
`;
}

// The tool's preview thumbnail (catalog index `preview` path), as a data-URI the card
// embeds in an <image>. A committed PNG preview is inlined as-is; an SVG preview rides
// in AS SVG - the same browser that rasterises the whole card paints it in one pass
// (isolated, like an <img>, so a brand illustration renders exactly as the gallery shows
// it). This is the key change from the resvg era: previews are no longer pre-flattened to
// PNG by a second, drifting interpreter (which is what turned the Geeko's gradient-filled
// body black). Returns null when there's no preview file, so the card falls back to a
// placeholder icon rather than the build dying.
function previewDataUri(previewPath: string | undefined): string | null {
  if (!previewPath) return null;
  const file = catalogFile(previewPath.replace(/^\/catalog\//, ''));
  if (!existsSync(file)) return null;
  if (file.endsWith('.png')) {
    return `data:image/png;base64,${readFileSync(file).toString('base64')}`;
  }
  if (file.endsWith('.svg')) {
    return `data:image/svg+xml,${encodeURIComponent(readFileSync(file, 'utf8'))}`;
  }
  return null;
}

async function main(): Promise<void> {
  const index = JSON.parse(readFileSync(catalogFile('tools/index.json'), 'utf8'));
  const tools: ToolEntry[] = Array.isArray(index.tools) ? index.tools : [];
  // Chrome (field/accent/ink + the brand's reverse logo) comes from the ACTIVE
  // profile's catalog, so each profile's cards are painted in its own brand. Read once:
  // the renderer paints with it and every card's input hash carries its fingerprint.
  const chrome = loadBrandChrome(ROOT);
  const chromeSig = chromeFingerprint(chrome);

  // Renderer is best-effort: a missing browser (or SUSE fonts) degrades stubs to the
  // committed cards / og.png rather than failing the whole web build (mirrors docs/og-image.ts).
  let renderer: ReturnType<typeof createToolCardRenderer> | null = null;
  let rasterizer: SvgRasterizer | null = null;
  // On Vercel, DON'T rasterise: cards are committed and ship via git (see header), and
  // Playwright's browser isn't installed there anyway. Refresh cards locally instead.
  if (process.env.VERCEL) {
    console.log('tool-og: on Vercel - using committed cards, skipping browser rasterisation');
  } else {
    try {
      rasterizer = await createSvgRasterizer(ROOT);
      renderer = createToolCardRenderer(rasterizer.rasterize, chrome);
    } catch (e) {
      console.log(`tool-og: card generation skipped (${(e as Error).message}); stubs fall back to committed cards / og.png`);
    }
  }

  // Stubs (HTML, no resvg needed) are git-ignored and rebuilt from scratch each run.
  // Cards (catalog/og/<id>.png) are COMMITTED and only (re)written when resvg is
  // available - never wiped - so a Vercel build (where resvg won't install) keeps the
  // committed cards rather than deleting them and falling back to og.png.
  rmSync(STUB_DIR, { recursive: true, force: true });
  mkdirSync(STUB_DIR, { recursive: true });
  mkdirSync(OG_DIR, { recursive: true });

  // Load the committed input-hash manifest (id → sig). Missing/corrupt → empty map, so a
  // first run (or a bumped OG_RENDER_VERSION) re-renders everything.
  let sigs: Record<string, string> = {};
  try {
    const parsed = JSON.parse(readFileSync(SIGS_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object') sigs = parsed as Record<string, string>;
  } catch { /* no manifest yet - treat every card as stale */ }

  let cards = 0, kept = 0, stubs = 0, withPreview = 0, overrides = 0;
  for (const t of tools) {
    if (!t.id || !t.name) continue;

    // Resolve the share image, priority order: author override (forced) → committed
    // generated card → generic og.png. `sized` is true only when the image is 1200×630.
    const override = authorOgImage(t.id);
    let image: string, sized: boolean;
    if (override) {
      image = override;            // author forces their own art; skip the default render
      sized = false;
      overrides++;
    } else {
      // Refresh the committed card when the browser is available (local build:web / dev:web).
      // With --preserve, keep an existing committed card and skip the re-render. Also skip
      // when the input-hash gate says the render inputs are unchanged AND the card exists.
      const cardPath = resolve(OG_DIR, `${t.id}.png`);
      const preview = previewDataUri(t.preview);
      const sig = sha256(JSON.stringify([
        OG_RENDER_VERSION, t.name, t.description ?? null, t.icon ?? null, preview ?? null, chromeSig,
        // The footer prints the site's host; an instance build's host joins the inputs so its
        // cards re-render, while lolly.tools signatures stay as they were.
        ...(SITE_URL === DEFAULT_SITE_URL ? [] : [new URL(SITE_URL).host]),
      ]));
      const gated = sigs[t.id] === sig && existsSync(cardPath);
      if (renderer && !(PRESERVE && existsSync(cardPath)) && !gated) {
        try {
          if (preview) withPreview++;
          const png = await renderer.render({ id: t.id, name: t.name, description: t.description as string, iconSvg: t.icon as string, previewDataUri: preview ?? undefined });
          // Walk the talk: stamp our own share card with the Lolly Imprint + a "made with
          // Lolly" C2PA credential before committing it (see scripts/lib/stamp-media.ts).
          // The same picture keeps the committed bytes, credential included, so a rebuild
          // whose inputs moved without changing the card rewrites nothing.
          const previous = existsSync(cardPath) ? readFileSync(cardPath) : null;
          const stamped = await stampBitmapStable(png, { id: t.id, name: t.name }, previous);
          if (stamped !== previous) { writeFileSync(cardPath, stamped); cards++; } else kept++;
          sigs[t.id] = sig;
        } catch (e) {
          console.log(`tool-og: ${t.id} card failed (${(e as Error).message})`);
        }
      }
      // Point at the committed card if it exists (just rendered, or shipped in the
      // repo on a resvg-less Vercel build); otherwise the generic card.
      if (existsSync(resolve(OG_DIR, `${t.id}.png`))) {
        image = `${SITE_URL}/catalog/og/${t.id}.png`;
        sized = true;
      } else {
        image = FALLBACK_IMG;
        sized = true;
      }
    }

    writeFileSync(resolve(STUB_DIR, `${t.id}.html`), stubHtml({
      id: t.id, name: t.name, description: t.description, category: t.category, formats: t.formats, image, sized,
    }));
    stubs++;
  }

  await rasterizer?.close();

  // Persist the input-hash manifest (committed). Deterministic (sorted keys) so an
  // unchanged build leaves no diff. Prune ids no longer in the catalog so it can't grow
  // unboundedly, but only when a renderer ran - a browser-less/Vercel build must not drop
  // sigs for tools whose committed cards it can't re-render.
  if (renderer) {
    const live = new Set(tools.filter(t => t.id && t.name).map(t => t.id as string));
    for (const id of Object.keys(sigs)) if (!live.has(id)) delete sigs[id];
  }
  const ordered: Record<string, string> = {};
  for (const id of Object.keys(sigs).sort()) ordered[id] = sigs[id] as string;
  writeFileSync(SIGS_FILE, `${JSON.stringify(ordered, null, 2)}\n`);

  const total = tools.filter(t => t.id && t.name).length;
  console.log(`✓ tool-og: ${stubs} stub${stubs === 1 ? '' : 's'}, ${cards} card${cards === 1 ? '' : 's'} refreshed, ${kept} re-rendered unchanged and kept (${withPreview} with preview, ${overrides} author override${overrides === 1 ? '' : 's'}); ${total - overrides} tools point at committed cards`);
  if (!renderer) console.log('tool-og: browser unavailable - kept committed catalog/og cards (regenerate locally with build:web/dev:web).');
}

main().catch(e => { console.error(e); process.exit(1); });
