#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Animated SVG card generator.
 *
 * A handful of tools are, at heart, a self-contained animated inline SVG driven by
 * pure CSS `@keyframes` (no JS, no hooks, no assets) - e.g. pose-geeko's posed Geeko
 * and digi-ad's scene loop. For those, the most PERFORMANT gallery preview isn't a
 * raster APNG/GIF or a <video>, but the tool's own vector artwork shipped as a
 * committed `tools/<id>/card.svg`: it animates natively inside the gallery's <img>
 * (CSS animations run in an <img>-referenced SVG), is GPU-composited, pauses when
 * off-screen, and is a few KB instead of hundreds.
 *
 * This renders the tool at its REAL DEFAULTS through the engine's own runtime, hooks
 * included, so the output is what the tool shows. It lifts the resolved <svg> + <style>
 * and re-wraps them as a standalone animated SVG (the <style> moves INSIDE the root svg so
 * its keyframes ship with it; a drawing that uses no class travels without one). It writes tools/<id>/card.svg from
 * the DEFAULT inputs, the gallery card. Run `pnpm run build:catalog` afterwards.
 *
 * AUTHENTICITY RULE (2026-07-31). A card is the tool's own render or it does not exist.
 * This script therefore stages NOTHING: no input overrides that make the default "a better
 * teaser", and no backdrop <rect> standing in for the HTML container the lift left behind.
 * Every card is TRANSPARENT wherever the tool itself paints nothing, and the surface behind
 * it is the gallery tile's own themed preview shade (.gtile-hero / .gcar in
 * shells/web/src/styles/parts/gallery.css) - which follows light/dark, where a baked-in
 * hex could not. A tool that only looks good with a staged backdrop or tuned inputs is
 * telling you about the tool's defaults, not about the card.
 *
 *   node scripts/build-svg-card.ts <toolId> [<toolId> ...]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { createRuntime, loadTool } from '../engine/src/index.ts';
import { toolDirs } from '@lolly-tools/node-shell/content-roots';
import { createCliBridge } from '../shells/cli/src/bridge.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const TOOL_DIRS = toolDirs();

// The tools that get a card, with no per-tool knobs: there is no backdrop and no
// input-override slot; see the authenticity rule above. Anything a card needs beyond
// "render the tool at its defaults" belongs in the tool.
//
// ONLY for tools whose canvas is a self-contained animated inline <svg> with no assets.
// digi-ad does NOT qualify - it's HTML/CSS <div> scenes + hooks.js, so it has no <svg> to
// lift; it ships its real `html` export instead (build-html-card.ts).
const CARDS = new Set([
  // Pose Geeko: the default pose, composited on the tile.
  'pose-geeko',
]);

/**
 * Lift the rendered tool's <svg> + <style> into ONE standalone
 * animated SVG string. The <style> moves inside the root <svg> so its @keyframes travel
 * with the file and animate natively in an <img>. Nothing is painted that the tool did
 * not paint - the card is transparent wherever the tool's own canvas is.
 */
function liftStandaloneSvg(
  html: string,
  toolId: string,
): string {
  if (html.includes('{{')) throw new Error(`${toolId}: unresolved Handlebars remain`);

  // Pull the <style> block, then REMOVE it from the html before locating the <svg>. A CSS
  // comment can contain literal "<svg>"/"<g>"/"<style>" text (e.g. docs about the export),
  // which would otherwise fool the greedy svg/style regexes into starting at the fake tag.
  // Strip CSS comments from the lifted stylesheet too - non-functional, smaller, and it
  // dodges the same landmine (a "</style>" in a comment would close the injected block early).
  const styleBlock = (html.match(/<style[^>]*>[\s\S]*?<\/style>/) || [''])[0];
  let style = styleBlock.replace(/^<style[^>]*>/, '').replace(/<\/style>\s*$/, '');
  style = style.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n{2,}/g, '\n').trim();

  const body = html.replace(styleBlock, '');                   // style gone → its comments can't fool the match
  const svgMatch = body.match(/<svg[\s\S]*<\/svg>/);           // outermost real svg span
  if (!svgMatch) throw new Error(`${toolId}: no <svg> in rendered template`);
  let svg = svgMatch[0];
  // A drawing whose parts carry no class and no inline var() paints itself, so the page's
  // stylesheet would only add weight. Its root's sizing (100% of the canvas) goes too.
  const withStyle = /\sclass=|var\(/.test(svg.slice(svg.indexOf('>')));
  if (!withStyle) svg = svg.replace(/^<svg[^>]*>/, (tag) => tag.replace(/\s(?:class|width|height)="[^"]*"/g, ''));

  // Standalone requirements: an explicit namespace, and a viewBox so the art has an intrinsic
  // coordinate box - an <img>/tile with no matching width/height STRETCHES a viewBox-less SVG.
  const openEnd = svg.indexOf('>');
  let openTag = svg.slice(0, openEnd);
  if (!/xmlns=/.test(openTag)) openTag = openTag.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
  const viewBox = (openTag.match(/viewBox="([^"]+)"/) || [, ''])[1]!;
  if (!viewBox) throw new Error(`${toolId}: lifted <svg> has no viewBox - the card would stretch in the tile`);
  // A viewBox alone is NOT enough: Safari's <img> reports a 300×150 fallback intrinsic for a
  // width/height-less SVG, so height:auto makes a 2:1 box and the art STRETCHES to fill it.
  // Emit explicit width/height (the viewBox extent) so every browser gets the true ratio.
  if (!/\swidth\s*=\s*"[0-9]/.test(openTag)) {
    const vbParts = viewBox.trim().split(/[\s,]+/);
    openTag = openTag.replace(/^<svg/, `<svg width="${vbParts[2]}" height="${vbParts[3]}"`);
  }
  svg = openTag + svg.slice(openEnd);

  // Inject the keyframe stylesheet INSIDE the root svg (so the animation travels with the
  // file). No backdrop rect is added: the HTML container's fill is the SHELL's, not the
  // tool's art, so painting a stand-in here would bake one theme's surface into the card.
  // The lifted art composites onto the tile's themed preview shade instead.
  // Escape `&` and `<` in the lifted CSS: a standalone SVG is parsed as strict XML (resvg AND
  // the browser's <img>/<object> loaders), where a raw `&` (e.g. in a comment "Scale & …", or
  // a CSS-nesting `&`) or `<` is a fatal "malformed entity". Escaping keeps the <style> valid
  // PCDATA in EVERY context - XML img/object AND an innerHTML inline - where CDATA would break
  // the latter (HTML parsers treat `<![CDATA[` as a bogus comment and drop the CSS). The XML/
  // HTML parser un-escapes before the CSS parser runs, so the stylesheet is byte-identical.
  if (!withStyle) return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`;
  const styleXml = style.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const inner = `\n<style>${styleXml}</style>\n`;
  svg = svg.replace(/>/, '>' + inner);   // after the opening tag
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`;
}

async function buildCard(toolId: string): Promise<void> {
  if (!CARDS.has(toolId)) throw new Error(`no card config for ${toolId}`);
  const dir = TOOL_DIRS.get(toolId)?.dir;
  if (!dir) throw new Error(`no such tool: ${toolId}`);

  // Through the real runtime, hooks included, so the card is what the tool draws.
  const host = await createCliBridge({ dom: new JSDOM('<!doctype html><html><body></body></html>') } as Parameters<typeof createCliBridge>[0]);
  const tool = await loadTool(toolId, async (path: string) => readFileSync(join(dir, path.slice(toolId.length + 1)), 'utf8'));
  const runtime = await createRuntime(tool, host, {} as never);

  const out = liftStandaloneSvg(runtime.getHydrated(), toolId);
  const file = join(dir, 'card.svg');
  writeFileSync(file, out);
  console.log(`✓ ${toolId}: wrote ${file.replace(ROOT, '')} (${(out.length / 1024).toFixed(1)} KB)`);
}

const ids = process.argv.slice(2);
if (!ids.length) { console.error('usage: node scripts/build-svg-card.ts <toolId> [...]'); process.exit(1); }
for (const id of ids) {
  if (!TOOL_DIRS.has(id)) { console.error(`✗ ${id}: no such tool`); continue; }
  try { await buildCard(id); } catch (e) { console.error(`✗ ${id}: ${(e as Error).message}`); }
}
