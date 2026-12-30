#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * App icons use the shared vector candy. The signed SVG editions
 * are maintained by scripts/gen-candy-assets.ts.
 * Run pnpm run icons to regenerate.
 *
 * The source is a vector, so we first rasterise it to a transparent master through our OWN
 * render path (Playwright/Chromium - the SAME engine the OG cards, previews and exports use),
 * NOT sharp's librsvg or resvg: the mark leans on `mix-blend-mode` and blur filters that the
 * standalone SVG interpreters drop (a fill collapses to solid black). sharp then does the
 * pure raster resizes from that master.
 *
 * What it regenerates (all committed - commit the diff like any other asset):
 *   • shells/web/public/icon.svg - a byte copy of the signed source, so the web
 *                                              shell (favicon, PWA, /info) can serve the SVG
 *                                              itself with its C2PA + RDF provenance intact
 *   • shells/web/public/icons/* - PWA icon-192/512, 512-maskable, apple-touch
 *   • shells/web/public/favicon.ico - 16/32/48 multi-size
 *   • shells/tauri-desktop/src-tauri/icons/* - via `tauri icon` (icns/ico/png/android/ios),
 *     plus the macOS and Linux `.lolly` document icons from `icon-primary.svg`
 *   • shells/tauri-mobile/src-tauri/icons/* - same, when the shell is mounted + installed
 *
 * og.png (the landing / default share card) is ALSO derived from icon.svg, but it carries
 * the wordmark + tagline in the brand font, so it is rendered through the Chromium card
 * path in scripts/build-og-base.ts - not here, where everything after the master is a pure
 * sharp resize.
 *
 * Degrades like the OG scripts: if Playwright / a render browser is unavailable, it keeps the
 * committed icons rather than failing a plain clone. sharp (native libvips) is a build-time
 * dep, same as the preview/OG pipeline.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, mkdtempSync, writeFileSync, rmSync, readFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp, { type Color } from 'sharp';
import { candyMark, centre, dark, iconStyles, radii, ribbons, type CandyLook } from './lib/candy-mark.ts';
import { createSvgRasterizer, type SvgRasterizer } from './lib/rasterize-svg-browser.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = resolve(ROOT, 'icon.svg');

/**
 * The signed source carries a `<style>` block that spins the shutter blades (3/6/9s)
 * and drifts the hue. Derived rasters are STATIC by decision (2026-08-10): a Chromium
 * screenshot would otherwise capture whatever animation frame the page happened to be
 * on (the 0% keyframe alone applies a 15° hue shift), making every derivative
 * nondeterministic and tinted. Strip the style block (and any SMIL animation elements)
 * from the STRING we rasterise - the signed file itself is never modified, and the
 * verbatim `shells/web/public/icon.svg` copy below stays byte-identical so its C2PA +
 * RDF provenance survives.
 */
export function staticIconSvg(svg: string): string {
  let out = svg;
  // Repeat until no opening tag remains - the signed source nests an empty <style>
  // inside the animation block, so one non-greedy pass leaves an orphan close tag.
  while (/<style\b/.test(out)) out = out.replace(/<style\b[^>]*>[\s\S]*?<\/style>/, '');
  return out
    .replace(/<\/style>/g, '') // orphan close tags left by nested blocks
    .replace(/<(animate|animateTransform|animateMotion|set)\b[^>]*\/>/g, '')
    .replace(/<(animate|animateTransform|animateMotion|set)\b[\s\S]*?<\/\1>/g, '');
}
// The transparent raster master every sharp resize below derives from. 1024² is the
// largest output (the Tauri master), so nothing upscales.
const MASTER = 1024;

// Backgrounds for the icons that must be OPAQUE (a masked/rounded platform icon shows
// its own corner fill, and iOS composites a transparent icon onto black). Pine is the
// brand field - the green swirl reads well on it, and it matches the app chrome.
const PINE = { r: 12, g: 50, b: 44, alpha: 1 };        // #0c322c
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

/** Inscribe the whole square in the outer ring. Leave a pixel of bleed for
 * antialiasing even at the four extreme corners. Rasterise at the final size
 * so the centre curl stays crisp. Never hide an uncovered pixel with a fill. */
async function iosIconPng(renderer: SvgRasterizer, look: CandyLook): Promise<Buffer> {
  const side = Math.SQRT2 * radii[0] * (1 - 2 / MASTER);
  const origin = centre - side / 2;
  const svg = candyMark(look).replace('viewBox="0 0 285.75 285.75"',
    `viewBox="${origin} ${origin} ${side} ${side}"`);
  const png = await renderer.rasterize(svg, { width: MASTER, height: MASTER, background: 'transparent' });
  if (!(await sharp(png).stats()).isOpaque) throw new Error('iOS candy does not cover the canvas');
  return sharp(png).removeAlpha().png().toBuffer();
}

async function replacePngSizes(dir: string, master: Buffer, match: RegExp) {
  for (const name of readdirSync(dir).filter(name => match.test(name))) {
    const file = join(dir, name);
    const { width, height } = await sharp(file).metadata();
    if (!width || !height) throw new Error('Missing icon size: ' + file);
    writeFileSync(file, await sharp(master).resize(width, height, { fit: 'cover' }).png().toBuffer());
  }
}

async function appleCopies(master: Buffer, appSet: string) {
  const mobile = resolve(ROOT,'shells/tauri-mobile');
  for(const dir of [appSet, join(mobile,'src-tauri/icons/ios'), resolve(ROOT,'shells/tauri-desktop/src-tauri/icons/ios')])
    await replacePngSizes(dir, master, /^AppIcon-.*x.*@.*\.png$/);
  await replacePngSizes(join(mobile,'ios-extensions/LollyMessages/Assets.xcassets/iMessage App Icon.stickersiconset'),master,/^icon-.*\.png$/);
  await sharp(master).resize(180).toFile(resolve(ROOT,'shells/web/public/icons/apple-touch-icon.png'));
}

async function androidCopies(android: string, master: Buffer) {
  const tile = '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="285.75" android:viewportHeight="285.75">\n' +
    ribbons.map(d => '  <path android:fillColor="#FFFFFFFF" android:pathData="'+d+'"/>').join('\n') +
    '\n</vector>\n';
  writeFileSync(join(android,'drawable/ic_qs_lolly.xml'),tile);
  for (const base of [android, ...['desktop','mobile'].map(shell=>resolve(ROOT,'shells/tauri-'+shell+'/src-tauri/icons/android'))]) {
    for(const dir of readdirSync(base).filter(name=>/^mipmap-[a-z]+dpi$/.test(name))) {
      const path = join(base,dir);
      await replacePngSizes(path,master,/^ic_launcher(_round)?\.png$/);
      const foreground = join(path,'ic_launcher_foreground.png');
      const { width } = await sharp(foreground).metadata();
      if (!width) throw new Error('Missing launcher size: '+foreground);
      writeFileSync(foreground,await iconPng(master,width,TRANSPARENT,0.18));
    }
  }
}

/** Square PNG buffer of the master at `size`, `contain`-fit on `bg`, inset by `pad` (0..0.5). */
async function iconPng(master: Buffer, size: number, bg: Color, pad = 0): Promise<Buffer> {
  const inner = Math.round(size * (1 - 2 * pad));
  const mark = await sharp(master)
    .resize(inner, inner, { fit: 'contain', background: TRANSPARENT })
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: mark, gravity: 'center' }])
    .png()
    .toBuffer();
}

/**
 * Minimal ICO container over PNG frames (every browser since IE11 reads PNG-in-ICO).
 * ICONDIR (6B) + one ICONDIRENTRY (16B) per frame + the PNG payloads.
 */
function encodeIco(frames: Array<{ size: number; png: Buffer }>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);            // reserved
  header.writeUInt16LE(1, 2);            // type: icon
  header.writeUInt16LE(frames.length, 4);

  const dir = Buffer.alloc(16 * frames.length);
  let offset = 6 + dir.length;
  frames.forEach((f, i) => {
    const e = i * 16;
    dir.writeUInt8(f.size >= 256 ? 0 : f.size, e + 0);   // width  (0 ⇒ 256)
    dir.writeUInt8(f.size >= 256 ? 0 : f.size, e + 1);   // height
    dir.writeUInt8(0, e + 2);            // palette
    dir.writeUInt8(0, e + 3);            // reserved
    dir.writeUInt16LE(1, e + 4);         // colour planes
    dir.writeUInt16LE(32, e + 6);        // bits per pixel
    dir.writeUInt32LE(f.png.length, e + 8);
    dir.writeUInt32LE(offset, e + 12);
    offset += f.png.length;
  });

  return Buffer.concat([header, dir, ...frames.map((f) => f.png)]);
}

/**
 * Compile a macOS AppIcon asset catalog with a LIGHT (icon-primary) and DARK
 * (icon-reverse) appearance into `Assets.car`. A plain `.icns` holds one appearance;
 * the compiled catalog + `CFBundleIconName` is the only way the Dock/Finder icon can
 * follow the system theme. Both variants are the full-fidelity Chromium masters (every
 * path + gradient), resized - never a flattened silhouette. Needs Xcode's `actool`;
 * degrades to keeping the committed `Assets.car` when actool (or a master) is absent.
 */
async function buildMacAppIconCatalog(light: Buffer, dark: Buffer, iconsDir: string): Promise<void> {
  try { execFileSync('xcrun', ['--find', 'actool'], { stdio: 'pipe' }); }
  catch { console.log('ℹ macOS AppIcon dark/light catalog skipped - actool (Xcode) not found'); return; }
  const work = mkdtempSync(join(tmpdir(), 'lolly-appicon-'));
  const setDir = join(work, 'AppIcon.xcassets', 'AppIcon.appiconset');
  mkdirSync(setDir, { recursive: true });
  const images: Array<Record<string, unknown>> = [];
  for (const pt of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const suffix = scale === 2 ? '@2x' : '';
      const lightName = `icon_${pt}x${pt}${suffix}.png`;
      const darkName = `icon_${pt}x${pt}${suffix}-dark.png`;
      writeFileSync(join(setDir, lightName), await iconPng(light, pt * scale, TRANSPARENT));
      writeFileSync(join(setDir, darkName), await iconPng(dark, pt * scale, TRANSPARENT));
      images.push({ idiom: 'mac', size: `${pt}x${pt}`, scale: `${scale}x`, filename: lightName });
      images.push({ idiom: 'mac', size: `${pt}x${pt}`, scale: `${scale}x`, filename: darkName, appearances: [{ appearance: 'luminosity', value: 'dark' }] });
    }
  }
  writeFileSync(join(setDir, 'Contents.json'), JSON.stringify({ images, info: { version: 1, author: 'lolly-icons' } }, null, 2));
  const out = join(work, 'compiled');
  mkdirSync(out, { recursive: true });
  try {
    execFileSync('xcrun', ['actool', join(work, 'AppIcon.xcassets'), '--compile', out, '--app-icon', 'AppIcon',
      '--platform', 'macosx', '--minimum-deployment-target', '11.0', '--output-partial-info-plist', join(work, 'partial.plist')], { stdio: 'pipe' });
    copyFileSync(join(out, 'Assets.car'), join(iconsDir, 'Assets.car'));
    console.log('✓ macOS AppIcon Assets.car (light + dark candy, all paths + gradients)');
  } catch (e) {
    console.log(`⚠ macOS AppIcon catalog failed (${(e as Error).message.split('\n')[0]})`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// iOS chooses a luminosity variant. Android launchers choose their own mask.
// Both receive the same silhouettes and only the bundled names are selectable.
async function buildChoices(renderer: SvgRasterizer) {
  const gen=resolve(ROOT,'shells/tauri-mobile/src-tauri/gen');
  const android=join(gen,'android/app/src/main/res');
  const apple=join(gen,'apple/Assets.xcassets');
  const put=(path:string,data:Buffer|string)=>{
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,data);
  };
  const render=(svg:string)=>renderer.rasterize(svg,{width:1280,height:1280,background:'transparent'});
  const mask=await render('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 285.75 285.75">'+
    ribbons.map((d,i)=>'<circle cx="142.875" cy="142.875" r="'+radii[i]+'" fill="black"/><path d="'+d+'" fill="white"/>').join('')+'</svg>');
  // Android reads the alpha of the monochrome layer. Luminance is the cut-out.
  const alpha=await sharp(await iconPng(mask,432,TRANSPARENT,0.18)).removeAlpha().greyscale().raw().toBuffer();
  put(join(android,'drawable-xxxhdpi/candy_mask.png'),await sharp({create:{width:432,height:432,channels:3,background:'white'}}).joinChannel(alpha,{raw:{width:432,height:432,channels:1}}).png().toBuffer());
  const colors=[];
  for (const [id,look] of Object.entries(iconStyles)) {
    const light=await render(candyMark(look.light));
    const lightIcon = await iosIconPng(renderer, look.light);
    const darkIcon = await iosIconPng(renderer, look.dark);
    const field=id==='spearmint'?'#033633':look.light.base;
    const setDir=join(apple,look.name+'.appiconset');
    const images=[];
    for(const variant of ['light','dark','tinted']){
      const filename=variant==='light'?'AppIcon-512@2x.png':'AppIcon-1024-'+variant+'.png';
      const pixels=variant==='light'?lightIcon:darkIcon;
      put(join(setDir,filename),variant==='tinted'?await sharp(pixels).greyscale().png().toBuffer():pixels);
      images.push({...(variant==='light'?{}:{appearances:[{appearance:'luminosity',value:variant}]}),filename,idiom:'universal',platform:'ios',size:'1024x1024'});
    }
    put(join(setDir,'Contents.json'),JSON.stringify({images,info:{author:'xcode',version:1}},null,2));
    put(resolve(ROOT,'shells/tauri-desktop/src-tauri/icons/'+id+'.png'),await iconPng(light,512,TRANSPARENT));
    put(resolve(ROOT,'shells/web/public/icons/'+id+'.png'),await sharp(lightIcon).resize(128).png().toBuffer());
    if(id==='spearmint') {
      await appleCopies(lightIcon,setDir);
      await androidCopies(android,light);
    }
    const launcher='candy_'+id;
    colors.push('  <color name="'+launcher+'_field">'+field+'</color>');
    put(join(android,'mipmap-xxxhdpi/'+launcher+'.png'),await iconPng(light,192,TRANSPARENT));
    put(join(android,'drawable-xxxhdpi/'+launcher+'_front.png'),await iconPng(light,432,TRANSPARENT,0.18));
    for(const v of [26,33]){
      put(join(android,'mipmap-anydpi-v'+v,launcher+'.xml'),[
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
        '  <background android:drawable="@color/'+launcher+'_field"/>',
        '  <foreground android:drawable="@drawable/'+launcher+'_front"/>',
        ...(v===33?['  <monochrome android:drawable="@drawable/candy_mask"/>']:[]),
        '</adaptive-icon>','',
      ].join('\n'));
    }
  }
  put(join(android,'values/candy_fields.xml'),['<resources>',...colors,'</resources>',''].join('\n'));
}


// The MCP initialize reply embeds the 32px artwork so clients can show
// the icon offline. Keep its deployed bundle in step with the source.
function updateDiscoveryIcon(): void {
  const path = resolve(ROOT, 'services/mcp/src/discovery.ts');
  const source = readFileSync(path, 'utf8');
  const slot = /const lollyDiscoveryMark = 'data:image\/png;base64,[a-zA-Z0-9+/=]+';/;
  if (!slot.test(source)) throw new Error('Missing MCP discovery icon');
  const png = readFileSync(resolve(ROOT, 'shells/tauri-desktop/flatpak/icon-32.png'));
  const next = source.replace(slot, "const lollyDiscoveryMark = 'data:image/png;base64," + png.toString('base64') + "';");
  const bundle = resolve(ROOT, 'api/mcp/[...path].js');
  if (next === source && existsSync(bundle) && readFileSync(bundle,'utf8').includes(png.toString('base64'))) return;
  if (next !== source) writeFileSync(path, next);
  execFileSync(process.execPath, ['scripts/build-mcp-fn.ts'], {cwd:ROOT,stdio:'inherit'});
}

async function main(): Promise<void> {
  if (!existsSync(SOURCE)) {
    console.error(`✗ ${SOURCE} not found - the icon pipeline needs icon.svg at the repo root.`);
    process.exit(1);
  }

  // Rasterise through Chromium to preserve the reflections.
  // A missing browser degrades to the committed icons (a plain clone isn't punished).
  let rasterizer: Awaited<ReturnType<typeof createSvgRasterizer>>;
  try {
    rasterizer = await createSvgRasterizer(ROOT);
  } catch (e) {
    console.log(`icons - skipped (${(e as Error).message}); kept the committed app icons.`);
    return;
  }
  let master: Buffer;
  // Use the editable signed primary for the hero and document bindings.
  const PRIMARY = resolve(ROOT, 'icon-primary.svg');
  let primaryMaster: Buffer | null = null;
  let reverseMaster: Buffer;
  try {
    await buildChoices(rasterizer);
    master = await rasterizer.rasterize(candyMark(), { width: MASTER, height: MASTER, background: 'transparent' });
    if (existsSync(PRIMARY)) {
      primaryMaster = await rasterizer.rasterize(staticIconSvg(readFileSync(PRIMARY, 'utf8')), { width: MASTER, height: MASTER, background: 'transparent' });
    }
    reverseMaster = await rasterizer.rasterize(candyMark(dark), { width: MASTER, height: MASTER, background: 'transparent' });
  } finally {
    await rasterizer.close();
  }
  const meta = await sharp(master).metadata();
  console.log(`source: candy-mark.ts → ${meta.width}×${meta.height} transparent master (alpha=${meta.hasAlpha})`);

  // ── Serve the signed SVG itself - a byte copy, so its C2PA + RDF provenance travels. ──
  copyFileSync(SOURCE, resolve(ROOT, 'shells/web/public/icon.svg'));
  console.log('✓ shells/web/public/icon.svg (signed source, verbatim copy)');
  // The component library uses the primary mark as its profile-independent artwork.
  for(const file of ['icon-primary.svg','icon-reverse.svg']) copyFileSync(resolve(ROOT,file),resolve(ROOT,'shells/web/public',file));

  // ── Web PWA icons + apple-touch. ──
  const webIcons = resolve(ROOT, 'shells/web/public/icons');
  mkdirSync(webIcons, { recursive: true });
  // "any"-purpose icons keep the round mark transparent (the launcher frames it);
  // The maskable PWA icon keeps the safe zone. Apple touch uses the iOS crop.
  writeFileSync(join(webIcons, 'icon-192.png'), await iconPng(master, 192, TRANSPARENT));
  writeFileSync(join(webIcons, 'icon-512.png'), await iconPng(master, 512, TRANSPARENT));
  writeFileSync(join(webIcons, 'icon-512-maskable.png'), await iconPng(master, 512, PINE, 0.14));
  await replacePngSizes(resolve(ROOT,'shells/chrome-extension/icons'),master,/^icon-\d+\.png$/);
  await replacePngSizes(resolve(ROOT,'shells/tauri-desktop/flatpak'),master,/^icon-\d+\.png$/);
  updateDiscoveryIcon();
  await sharp(master).resize(512).toFile(resolve(ROOT,'integrations/claude/lolly/.claude-plugin/icon.png'));
  console.log('✓ web icons (192, 512, 512-maskable, apple-touch)');

  // ── Docs hero still - a static frame of the 3-D primary mark. ──
  // The /info hero animates the signed icon.svg; `.hero-logo-still` covers it at
  // rest (and stays under reduced motion) with a static raster. It used to borrow
  // icon-512.png, which silently regressed the hero the day the PWA rasters
  // switched to the flat mark - so the still gets its own derivative, bound to its
  // own source (icon-primary.svg, the glossy 3-D lollipop).
  if (primaryMaster) {
    writeFileSync(join(webIcons, 'hero-still.png'), await iconPng(primaryMaster, 512, TRANSPARENT));
    console.log('✓ web icons hero-still.png (from icon-primary.svg)');
  }

  // ── favicon.ico - 16/32/48, transparent. ──
  const favSizes = [16, 32, 48];
  const frames = await Promise.all(
    favSizes.map(async (size) => ({ size, png: await iconPng(master, size, TRANSPARENT) })),
  );
  writeFileSync(resolve(ROOT, 'shells/web/public/favicon.ico'), encodeIco(frames));
  console.log('✓ favicon.ico (16/32/48)');

  // ── Tauri shells - `tauri icon` regenerates icns/ico/png/android/ios from one master. ──
  const masterFile = join(tmpdir(), `lolly-icon-master-${MASTER}.png`);
  await sharp(master).resize(MASTER, MASTER, { fit: 'contain', background: TRANSPARENT }).png().toFile(masterFile);
  for (const shell of ['shells/tauri-desktop', 'shells/tauri-mobile']) {
    const dir = resolve(ROOT, shell);
    const bin = join(dir, 'node_modules/.bin/tauri');
    if (!existsSync(bin)) {
      console.log(`ℹ ${shell}: tauri CLI not installed - skipped (run \`pnpm -C ${shell} install --frozen-lockfile\` to include it)`);
      continue;
    }
    // Tauri would also overwrite the universal iOS and adaptive Android sets.
    // Stage its output away from gen/ and copy just the desktop bundle formats.
    const generated = mkdtempSync(join(tmpdir(), 'lolly-bundle-'));
    try {
      execFileSync(bin, ['icon', masterFile, '--output', generated], { cwd: dir, stdio: 'pipe' });
      for(const file of readdirSync(generated)){
        if(!/\.(png|icns|ico)$/.test(file)) continue;
        const target=join(dir,'src-tauri/icons',file);
        if (existsSync(target)) copyFileSync(join(generated,file),target);
      }
      console.log(`✓ ${shell} icons (via tauri icon)`);
    } catch (e) {
      console.log(`⚠ ${shell}: tauri icon failed (${(e as Error).message.split('\n')[0]})`);
    } finally {
      rmSync(generated,{recursive:true,force:true});
    }
  }

  // ── Native `.lolly` document artwork - the rich primary mark, without a mock page. ──
  // Finder, GNOME Files and Dolphin already supply the file shape, name and kind. Baking
  // another sheet of paper around the mark makes a Lolly system look like a generic text
  // document and discards the dimensional primary artwork. Keep every native document icon
  // derived directly from icon-primary.svg so the platforms cannot drift apart again.
  if (primaryMaster) {
    const desktopDir = resolve(ROOT, 'shells/tauri-desktop');
    const desktopIcons = resolve(desktopDir, 'src-tauri/icons');
    // The Dock/Finder app icon: light icon-primary, dark icon-reverse, theme-aware via
    // a compiled asset catalog Tauri bundles (see tauri.conf.json resources + Info.plist).
    await buildMacAppIconCatalog(master, reverseMaster, desktopIcons);
    const documentPng = join(desktopIcons, 'lolly-document.png');
    writeFileSync(documentPng, await iconPng(primaryMaster, MASTER, TRANSPARENT));

    const linuxMimeIcons = resolve(desktopDir, 'linux/icons');
    for (const size of [32, 48, 64, 128, 256]) {
      const targetDir = join(linuxMimeIcons, `${size}x${size}`);
      mkdirSync(targetDir, { recursive: true });
      writeFileSync(
        join(targetDir, 'application-vnd.lolly+zip.png'),
        await iconPng(primaryMaster, size, TRANSPARENT),
      );
    }
    console.log('✓ GNOME/KDE .lolly MIME icons (icon-primary.svg, no page mockup)');

    const bin = join(desktopDir, 'node_modules/.bin/tauri');
    if (existsSync(bin)) {
      const generated = mkdtempSync(join(tmpdir(), 'lolly-document-icon-'));
      try {
        execFileSync(bin, ['icon', documentPng, '--output', generated], { cwd: desktopDir, stdio: 'pipe' });
        copyFileSync(join(generated, 'icon.icns'), join(desktopIcons, 'lolly-document.icns'));
        console.log('✓ macOS .lolly document icon (icon-primary.svg, no page mockup)');
      } catch (e) {
        console.log(`⚠ macOS .lolly document icon failed (${(e as Error).message.split('\n')[0]})`);
      } finally {
        rmSync(generated, { recursive: true, force: true });
      }
    } else {
      console.log('ℹ macOS .lolly document ICNS skipped - desktop Tauri CLI is not installed');
    }
  }
  rmSync(masterFile, { force: true });

  console.log('✓ app icons regenerated from the shared candy geometry');

}

main().catch((e) => { console.error(e); process.exit(1); });
