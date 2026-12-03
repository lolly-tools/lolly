#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Interface room capture for Plan 384 ("How a room is reviewed").
 *
 * Start the web shell once against the worktree:
 *   cd shells/web && node_modules/.bin/vite --port 5194 --strictPort --host 127.0.0.1
 *
 * Then capture every invented design system (or only the slugs named):
 *   node scripts/capture-interface-rooms.ts --base http://127.0.0.1:5194 --out <dir> [slug ...]
 *
 * One server answers for every fixture. Each fixture runs in a fresh browser context
 * whose network routes answer `/catalog/assets/index.json` (plain and `?paged=1`) and
 * the tool indexes with Lolly Demo's catalog pointed at `interface-rooms/<slug>/tokens`
 * and `interface-rooms/<slug>/logo(-reverse)`, each carrying its `sha256-` checksum
 * and byte length. Writes `<out>/<slug>-<view>-<look>.png` at 1440x900 for `home`,
 * `tool`, `board` and `components` across `light`, `dark` and `high-contrast`, plus
 * `<out>/computed.json` with the room's computed custom properties and `<html>`
 * attributes per shot.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type BrowserContext, type Page } from 'playwright';
import {
  catalogFile, contentRoots, contentUrlFile, readAssetIndex, readToolManifestText,
} from '../packages/node-shell/src/content-roots.ts';
import { SHELL_STARTUP_TIMEOUT_MS, waitForShellStartup } from '../packages/node-shell/src/shell-startup.ts';
import { webGpuLaunchArgs } from '../packages/node-shell/src/webgpu-launch.ts';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const FIXTURES = join(REPO, 'tests', 'fixtures', 'interface-rooms');

const VIEWPORT = { width: 1440, height: 900 } as const;
const HIDE_CHROME = '.welcome-dialog,.personalize-nudge,.brand-tips,.privacy-notice{display:none!important}';
const COMPUTED_VARS = [
  '--background',
  '--foreground',
  '--muted-foreground',
  '--primary',
  '--radius',
  '--shadow-2',
] as const;

type ViewName = 'home' | 'tool' | 'board' | 'components';
type LookName = 'light' | 'dark' | 'high-contrast';

const VIEWS: ReadonlyArray<{ name: ViewName; hash: string; ready: string; settleMs: number }> = [
  { name: 'home', hash: '#/', ready: '.gallery-card, #gallery-grid, main', settleMs: 1000 },
  { name: 'tool', hash: '#/tool/quote-card', ready: '.tool-canvas', settleMs: 2000 },
  { name: 'board', hash: '#/start', ready: '[data-brand-editor], #view section, #view h1', settleMs: 1200 },
  { name: 'components', hash: '#/components', ready: '#view section, #view h1, #view h2', settleMs: 800 },
];

const LOOKS: readonly LookName[] = ['light', 'dark', 'high-contrast'];

const MIME: Readonly<Record<string, string>> = {
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

const ISOLATION_HEADERS: Readonly<Record<string, string>> = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-cache',
};

/** Parse `--name value` and `--name=value` flags alongside positional fixture slugs. */
function parseArgs(argv: readonly string[]): { base: string; out: string; slugs: string[] } {
  let base = 'http://127.0.0.1:5194';
  let out = '';
  const slugs: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--base' && argv[i + 1]) { base = argv[++i]!; continue; }
    if (arg.startsWith('--base=')) { base = arg.slice('--base='.length); continue; }
    if (arg === '--out' && argv[i + 1]) { out = argv[++i]!; continue; }
    if (arg.startsWith('--out=')) { out = arg.slice('--out='.length); continue; }
    if (arg.startsWith('--')) throw new Error(`Unknown flag: ${arg}`);
    slugs.push(arg);
  }
  if (!out) throw new Error('Missing --out <dir>.');
  const all = readdirSync(FIXTURES).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)).sort();
  for (const slug of slugs) {
    if (!all.includes(slug)) throw new Error(`Unknown interface room fixture "${slug}" (have: ${all.join(', ')})`);
  }
  return { base: base.replace(/\/+$/, ''), out: resolve(out), slugs: slugs.length ? slugs : all };
}

/** SRI SHA-256 (`sha256-<base64>`), matching shells/web/src/bridge/asset-checksum.ts. */
function sha256Sri(bytes: Buffer): string {
  return `sha256-${createHash('sha256').update(bytes).digest('base64')}`;
}

const demoRoots = contentRoots({ profile: 'lolly-demo', root: REPO });
const demoBaseIndex = readAssetIndex(demoRoots);
const demoToolIndex = readFileSync(catalogFile('tools/index.json', demoRoots));
const demoSlimIndex = readFileSync(catalogFile('tools/index.slim.json', demoRoots));

interface PreparedFixture {
  slug: string;
  label: string;
  tokensId: string;
  indexBytes: Buffer;
  files: ReadonlyMap<string, { contentType: string; body: Buffer }>;
}

/** Build the Lolly Demo catalog index and static asset map for one room fixture. */
function prepareFixture(slug: string): PreparedFixture {
  const tokenBytes = readFileSync(join(FIXTURES, `${slug}.json`));
  const doc = JSON.parse(tokenBytes.toString('utf8')) as { $description?: unknown };
  const desc = typeof doc.$description === 'string' ? doc.$description : slug;
  const label = desc.split(',')[0]!.trim() || slug;

  const tokensId = `interface-rooms/${slug}/tokens`;
  const tokensUrl = `/catalog/assets/interface-rooms/${slug}/tokens.json`;
  const logoId = `interface-rooms/${slug}/logo`;
  const logoUrl = `/catalog/assets/interface-rooms/${slug}/logo.svg`;
  const logoReverseId = `interface-rooms/${slug}/logo-reverse`;
  const logoReverseUrl = `/catalog/assets/interface-rooms/${slug}/logo-reverse.svg`;

  const logoBytes = readFileSync(join(FIXTURES, `${slug}-logo.svg`));
  const logoReverseBytes = readFileSync(join(FIXTURES, `${slug}-logo-reverse.svg`));

  const tokensAsset = {
    id: tokensId,
    name: label,
    description: desc,
    type: 'tokens',
    version: '1.0.0',
    tier: 'core',
    tags: ['tokens', 'brand', 'dtcg'],
    formats: [{ format: 'json', url: tokensUrl, checksum: sha256Sri(tokenBytes), size: tokenBytes.byteLength }],
  };
  const logoAsset = {
    id: logoId,
    name: `${label} - Logo`,
    description: `Horizontal mark for ${label} on light grounds.`,
    type: 'vector',
    version: '1.0.0',
    tier: 'core',
    tags: ['logo', 'horizontal', 'primary', 'on-light'],
    formats: [{ format: 'svg', url: logoUrl, checksum: sha256Sri(logoBytes), size: logoBytes.byteLength }],
  };
  const logoReverseAsset = {
    id: logoReverseId,
    name: `${label} - Logo reverse`,
    description: `Horizontal mark for ${label} on dark grounds.`,
    type: 'vector',
    version: '1.0.0',
    tier: 'core',
    tags: ['logo', 'horizontal', 'reverse', 'on-dark'],
    formats: [{ format: 'svg', url: logoReverseUrl, checksum: sha256Sri(logoReverseBytes), size: logoReverseBytes.byteLength }],
  };

  const keptAssets = demoBaseIndex.assets.filter(asset => (asset as { type?: unknown }).type !== 'tokens');
  const restIndex = { ...(demoBaseIndex as Record<string, unknown>) };
  delete restIndex.companionDesignSystems;
  const indexObj = {
    ...restIndex,
    brandTokens: tokensId,
    assets: [tokensAsset, logoAsset, logoReverseAsset, ...keptAssets],
  };
  const indexBytes = Buffer.from(JSON.stringify(indexObj), 'utf8');

  const files = new Map<string, { contentType: string; body: Buffer }>([
    [tokensUrl, { contentType: MIME['.json']!, body: tokenBytes }],
    [logoUrl, { contentType: MIME['.svg']!, body: logoBytes }],
    [logoReverseUrl, { contentType: MIME['.svg']!, body: logoReverseBytes }],
    ['/catalog/tools/index.json', { contentType: MIME['.json']!, body: demoToolIndex }],
    ['/catalog/tools/index.slim.json', { contentType: MIME['.json']!, body: demoSlimIndex }],
  ]);
  return { slug, label, tokensId, indexBytes, files };
}

/** Route Lolly Demo's catalog and the fixture's tokens and marks without a second server. */
async function installFixtureRoutes(ctx: BrowserContext, fixture: PreparedFixture): Promise<void> {
  const etag = `"interface-room-${fixture.slug}"`;
  await ctx.route('**/*', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/catalog/assets/index.json') {
      await route.fulfill({
        status: 200,
        headers: { ...ISOLATION_HEADERS, 'Content-Type': MIME['.json']!, ETag: etag },
        body: fixture.indexBytes,
      });
      return;
    }
    const direct = fixture.files.get(pathname);
    if (direct) {
      await route.fulfill({
        status: 200,
        headers: { ...ISOLATION_HEADERS, 'Content-Type': direct.contentType },
        body: direct.body,
      });
      return;
    }
    if (pathname.startsWith('/catalog/') || pathname.startsWith('/tools/')) {
      const manifestId = /^\/tools\/([^/]+)\/tool\.json$/.exec(pathname)?.[1];
      if (manifestId) {
        try {
          const text = readToolManifestText(manifestId, demoRoots);
          await route.fulfill({
            status: 200,
            headers: { ...ISOLATION_HEADERS, 'Content-Type': MIME['.json']! },
            body: Buffer.from(text, 'utf8'),
          });
          return;
        } catch { /* fall through to the dev server */ }
      }
      const disk = contentUrlFile(pathname, demoRoots);
      if (disk && existsSync(disk) && statSync(disk).isFile()) {
        await route.fulfill({
          status: 200,
          headers: { ...ISOLATION_HEADERS, 'Content-Type': MIME[extname(disk).toLowerCase()] ?? 'application/octet-stream' },
          body: readFileSync(disk),
        });
        return;
      }
    }
    await route.continue();
  });
}

/** Navigate to one hash route and wait until the view, the room and its images settle. */
async function openView(page: Page, base: string, view: (typeof VIEWS)[number]): Promise<void> {
  const target = `${base}/${view.hash}`;
  const current = page.url();
  const inPage = current !== target && current.split('#')[0] === target.split('#')[0];
  if (inPage) {
    await page.evaluate(() => {
      (window as unknown as { __roomHashArrived?: boolean }).__roomHashArrived = false;
      addEventListener('hashchange', () => {
        (window as unknown as { __roomHashArrived?: boolean }).__roomHashArrived = true;
      }, { once: true });
    });
  }
  await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.addStyleTag({ content: HIDE_CHROME }).catch(() => {});
  await page.waitForFunction(([waitHash]) => {
    const arrived = !waitHash || (window as unknown as { __roomHashArrived?: boolean }).__roomHashArrived === true;
    const host = document.getElementById('view');
    return arrived && !!host && !host.hasAttribute('data-route-mounting');
  }, [inPage] as const, { timeout: SHELL_STARTUP_TIMEOUT_MS, polling: 100 });
  await waitForShellStartup(page, SHELL_STARTUP_TIMEOUT_MS);
  await page.waitForFunction(() => document.getElementById('brand-chrome-vars') !== null, undefined, {
    timeout: 15_000,
    polling: 100,
  });
  await page.locator(view.ready).first().waitFor({ state: 'attached', timeout: 30_000 }).catch(() => {});
  if (view.name === 'tool') {
    const chooser = page.locator('[class*="tmpl-chooser"]').first();
    const opened = await chooser.waitFor({ state: 'visible', timeout: 1500 }).then(() => true, () => false);
    if (opened) {
      await page.keyboard.press('Escape');
      await chooser.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
    }
  }
  await page.evaluate(async () => {
    const bound = (p: Promise<unknown>) => Promise.race([p, new Promise<void>(done => setTimeout(done, 2000))]);
    if (document.fonts?.ready) await bound(document.fonts.ready);
    await bound(Promise.all(Array.from(document.images).filter(img => img.loading !== 'lazy').map(img => (
      img.complete ? Promise.resolve() : new Promise<void>(done => {
        img.addEventListener('load', () => done(), { once: true });
        img.addEventListener('error', () => done(), { once: true });
      })
    ))));
  }).catch(() => {});
  await page.waitForTimeout(view.settleMs);
}

interface ShotReading {
  view: ViewName;
  look: LookName;
  vars: Record<(typeof COMPUTED_VARS)[number], string>;
  html: Record<string, string>;
}

interface FixtureReport {
  label: string;
  tokens: string;
  shots: Record<string, ShotReading>;
  errors?: string[];
}

async function readShot(page: Page, view: ViewName, look: LookName): Promise<ShotReading> {
  const { vars, html } = await page.evaluate((names) => {
    const cs = getComputedStyle(document.documentElement);
    const values = Object.fromEntries(names.map(name => [name, cs.getPropertyValue(name).trim()])) as Record<string, string>;
    const attrs = Object.fromEntries(Array.from(document.documentElement.attributes).map(a => [a.name, a.value]));
    return { vars: values, html: attrs };
  }, [...COMPUTED_VARS]);
  return { view, look, vars: vars as ShotReading['vars'], html };
}

async function main(): Promise<void> {
  const { base, out, slugs } = parseArgs(process.argv.slice(2));
  mkdirSync(out, { recursive: true });

  const browser = await chromium.launch({ headless: true, args: webGpuLaunchArgs('software') });
  const report: Record<string, FixtureReport> = {};
  try {
    for (const slug of slugs) {
      const fixture = prepareFixture(slug);
      const ctx = await browser.newContext({
        viewport: VIEWPORT,
        colorScheme: 'light',
        reducedMotion: 'reduce',
      });
      await installFixtureRoutes(ctx, fixture);
      const entry: FixtureReport = { label: fixture.label, tokens: fixture.tokensId, shots: {} };
      const errors: string[] = [];

      for (const look of LOOKS) {
        const page = await ctx.newPage();
        page.on('pageerror', err => errors.push(`${look}: ${err.message.slice(0, 200)}`));
        await page.addInitScript(({ chosenLook, hideCss }) => {
          if (chosenLook === 'high-contrast') {
            localStorage.removeItem('theme');
            localStorage.setItem('lolly-a11y', JSON.stringify({ highContrast: true }));
          } else {
            localStorage.setItem('theme', chosenLook);
            localStorage.removeItem('lolly-a11y');
          }
          const inject = (): void => {
            if (!document.head || document.getElementById('capture-hide-chrome')) return;
            const style = document.createElement('style');
            style.id = 'capture-hide-chrome';
            style.textContent = hideCss;
            document.head.appendChild(style);
          };
          if (document.head) inject();
          else addEventListener('DOMContentLoaded', inject, { once: true });
        }, { chosenLook: look, hideCss: HIDE_CHROME });

        for (const view of VIEWS) {
          await openView(page, base, view);
          const file = `${slug}-${view.name}-${look}.png`;
          await page.screenshot({ path: join(out, file) });
          entry.shots[file] = await readShot(page, view.name, look);
        }
        await page.close();
      }

      if (errors.length) entry.errors = errors;
      report[slug] = entry;
      await ctx.close();
      console.log(`${slug} (${fixture.label}): ${Object.keys(entry.shots).length} shots${errors.length ? ` (${errors.length} page errors)` : ''}`);
    }
  } finally {
    await browser.close();
  }

  const computedPath = join(out, 'computed.json');
  let merged: Record<string, unknown> = {};
  try { merged = JSON.parse(readFileSync(computedPath, 'utf8')) as Record<string, unknown>; } catch { /* first run */ }
  writeFileSync(computedPath, `${JSON.stringify({ ...merged, ...report }, null, 2)}\n`);
  console.log(`wrote ${computedPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
