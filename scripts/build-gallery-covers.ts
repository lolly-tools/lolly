#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Bake each tool's gallery cover, so a first visit paints without rendering anything.
 *
 * One command bakes one profile. It starts a web shell for that profile and stops the
 * shell when the bake is done:
 *
 *   node scripts/build-gallery-covers.ts --profile=lolly-demo
 *   node scripts/build-gallery-covers.ts --all          # every mounted profile in turn
 *
 * Pass --url=<a shell already serving that profile> to use a running one instead.
 * Pass --headful to bake in a visible browser window when the headless one cannot draw
 * every cover.
 *
 * It opens the real gallery on a clean profile, once per theme, waits for the live covers,
 * and saves each tool's first cover under catalog/previews/covers/ with
 * catalog/previews/covers.json. Vector stays vector when the file is small; a heavy cover is
 * saved as WebP at twice card size. lib/gallery-covers.ts uses a file only when the visitor's
 * context hash, tool version and cover all match.
 *
 * A bake goes out of date in two ways, and they do not cost the same. A new tool version
 * retires that one tool's cover. A change to a token document retires EVERY cover, because
 * the context hash takes in each resolved token outside the interface room
 * (`color.chrome.*` and `lolly.ui.*` are stripped before hashing, so an interface edit
 * retires no cover). The manifest therefore records what the bake was drawn from
 * (scripts/lib/cover-source.ts), and validate-catalog fails when the design system has
 * moved on. Bake again after changing a design system; after a tool version or a cover
 * changes, a bake rewrites only the files that differ.
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { catalogFile, contentRoots, readBrandAssetIndex } from '../packages/node-shell/src/content-roots.ts';
import { webGpuLaunchArgs } from '../packages/node-shell/src/webgpu-launch.ts';
import { coverSourceFingerprint } from './lib/cover-source.ts';
import { applyProfileArg } from './lib/profile-arg.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name: string): string | undefined => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');

// --all runs this script once for each profile whose packs are on disk. A private pack
// that is not mounted is skipped, as build-catalog-all.ts skips one.
if (process.argv.includes('--all')) {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'profiles.json'), 'utf8')) as { profiles: Record<string, { tools: string[]; catalog: string }> };
  for (const [name, p] of Object.entries(cfg.profiles)) {
    if (![...p.tools, p.catalog].every((r) => existsSync(join(ROOT, r)))) { console.log(`${name}: packs not mounted, skipped`); continue; }
    console.log(`\n${name}`);
    execFileSync('node', [fileURLToPath(import.meta.url), `--profile=${name}`, ...process.argv.slice(2).filter((a) => a !== '--all' && !a.startsWith('--profile=') && !a.startsWith('--url='))], { cwd: ROOT, stdio: 'inherit' });
  }
  process.exit(0);
}

applyProfileArg();
const roots = contentRoots();

/** A web shell for this profile on a free local port, for the length of one bake. */
async function serveProfile(): Promise<{ url: string; stop(): void }> {
  const port = await new Promise<number>((done, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, '127.0.0.1', () => { const { port: free } = probe.address() as { port: number }; probe.close(() => done(free)); });
  });
  const child = spawn('pnpm', ['exec', 'vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: join(ROOT, 'shells', 'web'),
    env: { ...process.env, LOLLY_PROFILE: roots.profile },
    stdio: 'ignore',
  });
  const url = `http://127.0.0.1:${port}`;
  const stop = (): void => { child.kill('SIGTERM'); };
  process.once('exit', stop);
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`The web shell for ${roots.profile} stopped before it was ready`);
    if (await fetch(`${url}/`).then((r) => r.ok, () => false)) return { url, stop };
    await new Promise((r) => setTimeout(r, 500));
  }
  stop();
  throw new Error(`The web shell for ${roots.profile} did not answer on ${url}`);
}

const served = arg('url') ? null : await serveProfile();
const base = (arg('url') ?? served!.url).replace(/\/$/, '');
const THEMES = ['light', 'dark'] as const;
/** A vector cover this small costs less than its raster twin and stays sharp. */
const MAX_SVG_BYTES = 180_000;
const CARD_WIDTH = 656;
const WAIT_MS = Number(arg('wait') ?? 240_000);
// How many 3 second checks in a row must show no new cover before the gallery counts as quiet.
// Covers that need the GPU (3D, audio, video) can each take longer than the default 18 seconds.
const QUIET_CHECKS = Math.max(1, Number(arg('quiet') ?? 6));

const out = catalogFile('previews/covers', roots);
mkdirSync(out, { recursive: true });

interface Saved { templateId?: string; file: string }
interface Manifest { v: 1; source: { fingerprint: string }; contexts: Record<string, string>; covers: Record<string, { version: string; [theme: string]: Saved | string }> }
const manifest: Manifest = { v: 1, source: { fingerprint: coverSourceFingerprint(readBrandAssetIndex(roots).assets) }, contexts: {}, covers: {} };
const index = await (await fetch(`${base}/catalog/tools/index.json`)).json() as { tools: Array<{ id: string; version: string }> };
const versions = new Map(index.tools.map((t) => [t.id, t.version]));

const kept = new Set<string>();
// --headful opens a window, for a machine whose headless browser cannot draw every cover
// (3D and audio covers need a real GPU). A bake that draws fewer covers deletes the rest.
const browser = await chromium.launch({ channel: 'chrome', headless: !process.argv.includes('--headful'), args: webGpuLaunchArgs('auto') });
for (const theme of THEMES) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: theme, serviceWorkers: 'block' });
  await context.addInitScript(() => { (globalThis as unknown as { __lollyBakeCovers: boolean }).__lollyBakeCovers = true; });
  const page = await context.newPage();
  // Alphabetical order exposes every tool, including cards filed in the default folder.
  await page.goto(`${base}/#/?sort=az`, { waitUntil: 'load', timeout: 180_000 });
  await page.waitForSelector('.gtile', { timeout: 120_000 });
  for (const name of ['Skip for now', 'Got it']) {
    const b = page.getByText(name, { exact: true }).first();
    if (await b.count()) await b.click({ timeout: 3000 }).catch(() => {});
  }
  await page.addStyleTag({ content: '.gtile,.gtile *{content-visibility:visible!important}' });
  // Walk the page so the queue reaches every card, then wait for it to go quiet.
  const height = await page.evaluate(() => document.scrollingElement!.scrollHeight);
  for (let y = 0; y < height; y += 600) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(1200);
  }
  const started = Date.now();
  let last = -1, quiet = 0, focusStep = 0;
  while (Date.now() - started < WAIT_MS && quiet < QUIET_CHECKS) {
    await page.evaluate((step) => {
      const pending = [...document.querySelectorAll<HTMLElement>('.gtile[data-tool-id]')]
        .filter((tile) => {
          const img = tile.querySelector<HTMLImageElement>('.gcar-slide--ex:first-of-type img.gcar-img');
          return img && !img.getAttribute('src');
        });
      if (pending.length) pending[step % pending.length]!.scrollIntoView({ block: 'center' });
    }, focusStep++);
    await page.waitForTimeout(3000);
    const ready = await page.evaluate(() => document.querySelectorAll('.gtile .gcar-slide--ex:first-of-type img.gcar-img[src]').length);
    quiet = ready === last ? quiet + 1 : 0;
    last = ready;
  }
  const hash = await page.evaluate(() => (globalThis as unknown as { __lollyCoverContext?: string }).__lollyCoverContext);
  if (!hash) throw new Error('The gallery never reported its context hash');
  manifest.contexts[hash] = theme;
  const covers = await page.evaluate(async (cardWidth) => {
    const rows: Array<{ id: string; href: string; src: string; webp: string | null }> = [];
    for (const tile of document.querySelectorAll<HTMLElement>('.gtile[data-tool-id]')) {
      const slide = tile.querySelector<HTMLElement>('.gcar-slide--ex');
      const img = slide?.querySelector<HTMLImageElement>('img.gcar-img[src]');
      if (!slide || !img?.naturalWidth) continue;
      // A cover arrives as a data: address or, for the heavier tools (3D, audio, video),
      // as a blob: address. A blob is read here, in the page that owns it: a vector comes
      // back as its text, and a picture is taken from the canvas below.
      let src = img.src;
      if (src.startsWith('blob:')) {
        try {
          const blob = await (await fetch(src)).blob();
          src = blob.type.includes('svg') ? `data:image/svg+xml,${encodeURIComponent(await blob.text())}` : `data:${blob.type || 'image/png'};base64,`;
        } catch { continue; }
      }
      if (src.startsWith('data:image/svg+xml')) {
        try {
          const comma = src.indexOf(',');
          const head = src.slice(0, comma);
          const body = src.slice(comma + 1);
          let svgText = head.endsWith(';base64') ? atob(body) : decodeURIComponent(body);
          const blobs = [...new Set(svgText.match(/blob:https?:\/\/[^"')\s>]+/g) ?? [])];
          for (const blobUrl of blobs) {
            try {
              const b = await (await fetch(blobUrl)).blob();
              const inlined = await new Promise<string>((res, rej) => {
                const reader = new FileReader();
                reader.onload = () => res(String(reader.result));
                reader.onerror = () => rej(reader.error);
                reader.readAsDataURL(b);
              });
              svgText = svgText.split(blobUrl).join(inlined);
            } catch { /* fall back to webp check below if revoked */ }
          }
          src = `data:image/svg+xml,${encodeURIComponent(svgText)}`;
        } catch { /* keep original src */ }
      }
      if (!src.startsWith('data:')) continue;
      let webp: string | null = null;
      try {
        // A responsive SVG can report a 150px intrinsic size even when it
        // contains a high resolution render. Draw it at the card's full size.
        const limit = src.startsWith('data:image/svg+xml') ? Infinity : 1;
        const scale = Math.min(limit, cardWidth / img.naturalWidth, (cardWidth * 0.75) / img.naturalHeight) || 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        webp = canvas.toDataURL('image/webp', 0.84);
      } catch { webp = null; }
      rows.push({ id: tile.dataset.toolId!, href: slide.querySelector('a')?.getAttribute('href') ?? '', src, webp });
    }
    return rows;
  }, CARD_WIDTH);
  let bytes = 0, saved = 0, written = 0;
  for (const cover of covers) {
    const version = versions.get(cover.id);
    if (!version) continue;
    const comma = cover.src.indexOf(',');
    const head = cover.src.slice(0, comma);
    const body = cover.src.slice(comma + 1);
    const svg = head.startsWith('data:image/svg+xml')
      ? (head.endsWith(';base64') ? Buffer.from(body, 'base64') : Buffer.from(decodeURIComponent(body)))
      : null;
    // A cover with a full-size photo inside the SVG can duplicate the
    // original asset on every first visit. Keep small vector artwork intact.
    const embeddedRaster = svg && /data:image\/(?:webp|png|jpe?g);base64,/i.test(svg.toString('utf8'));
    const webp = cover.webp ? Buffer.from(cover.webp.split(',')[1]!, 'base64') : null;
    const useSvg = svg && !svg.includes('blob:') && svg.length <= MAX_SVG_BYTES
      && !(embeddedRaster && webp && svg.length > 2 * webp.length);
    const data = useSvg ? svg : webp;
    if (!data) continue;
    const name = `${cover.id}.${theme}.${useSvg ? 'svg' : 'webp'}`;
    const target = join(out, name);
    if (!existsSync(target) || !readFileSync(target).equals(data)) { writeFileSync(target, data); written += 1; }
    kept.add(name);
    bytes += data.length; saved += 1;
    const templateId = /[?&]template=([^&]+)/.exec(cover.href)?.[1];
    manifest.covers[cover.id] ??= { version };
    manifest.covers[cover.id]![theme] = { ...(templateId ? { templateId: decodeURIComponent(templateId) } : {}), file: `/catalog/previews/covers/${name}` };
  }
  console.log(`${theme}: ${saved} covers, ${(bytes / 1024 / 1024).toFixed(1)} MB, ${written} files changed`);
  await context.close();
}
await browser.close();
served?.stop();
// A cover that was not drawn this time belongs to no entry, so the file goes.
for (const name of readdirSync(out)) if (!kept.has(name)) rmSync(join(out, name), { force: true });
writeFileSync(catalogFile('previews/covers.json', roots), `${JSON.stringify(manifest, null, 1)}\n`);
console.log(`Wrote ${Object.keys(manifest.covers).length} tools to ${catalogFile('previews/covers.json', roots)}`);
