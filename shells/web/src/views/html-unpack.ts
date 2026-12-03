// SPDX-License-Identifier: MPL-2.0
/** Passive HTML extraction. Linked resources are counted, never requested. */
import { parseColorToSrgb8, type PageText } from '@lolly/engine';
import { readColorTable, type ColorSwatch } from './pdf-import.ts';
import type { UnpackHandle } from './unpack-open.ts';
import { svgFonts, svgFontFamilies, svgImages, svgPalette, svgVectors } from './svg-unpack.ts';

const hex2 = (n: number): string => n.toString(16).padStart(2, '0');

function cssVarSwatches(source: string): ColorSwatch[] {
  const out: ColorSwatch[] = [];
  const seen = new Set<string>();
  const re = /--([a-zA-Z0-9_-]{1,60})\s*:\s*([^;}{]{1,120})/g;
  let m: RegExpExecArray | null;
  let guard = 0;
  while (guard++ < 2_000 && (m = re.exec(source))) {
    const rgba = parseColorToSrgb8(m[2]!.trim());
    if (!rgba) continue;
    const hex = `#${hex2(rgba[0])}${hex2(rgba[1])}${hex2(rgba[2])}`;
    const name = m[1]!.replace(/[-_]+/g, ' ').trim();
    const key = `${name.toLowerCase()}|${hex}`;
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, hex, hexFrom: 'stated', page: 1 });
    if (out.length >= 100) break;
  }
  return out;
}

export async function openHtmlFile(file: Blob): Promise<UnpackHandle> {
  if (file.size > 32 * 1024 * 1024) throw new Error('This HTML file is too large to unpack.');
  const source = await file.text();
  // A detached template keeps scripts, images and frames inert during parsing.
  const template = document.createElement('template');
  template.innerHTML = source;
  const doc = document.implementation.createHTMLDocument('');
  doc.body.append(template.content.cloneNode(true));
  doc.querySelectorAll('script,iframe,object,embed,template').forEach(el => { el.remove(); });
  const fonts = svgFonts(doc);
  const rawTitle = doc.querySelector('title')?.textContent?.replace(/\s+/g, ' ').trim();
  const title = rawTitle && rawTitle.length <= 120 ? rawTitle : undefined;
  const fontFamilies = svgFontFamilies(doc);
  for (const svg of doc.querySelectorAll('svg')) {
    if (svg.parentElement?.closest('svg')) continue;
    const frame = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.replaceWith(frame);
    frame.append(svg);
  }
  const vectors = svgVectors(doc);
  for (const img of doc.querySelectorAll('img')) {
    const image = doc.createElementNS('http://www.w3.org/2000/svg', 'image');
    for (const attr of ['width', 'height']) image.setAttribute(attr, img.getAttribute(attr) || '0');
    image.setAttribute('href', img.getAttribute('src') || img.getAttribute('srcset') || '');
    img.replaceWith(image);
  }
  const images = svgImages(doc);
  doc.querySelectorAll('style,link,meta,title,svg,[hidden]').forEach(el => { el.remove(); });
  doc.querySelectorAll('br,p,div,li,h1,h2,h3,h4,h5,h6,tr,section,article').forEach(el => { el.append('\n'); });
  const lines = (doc.body.textContent || '').split('\n').map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const text = lines.join('\n\n');
  const tableSwatches = readColorTable([{
    page: 1,
    lines: lines.slice(0, 1_000).map((line, idx) => ({ text: line, x: 0, y: idx * 16, w: line.length * 7, h: 12 })),
  }]);
  const swatches = tableSwatches.length ? tableSwatches : cssVarSwatches(source);
  const palette = [...new Set([...swatches.map(s => s.hex), ...svgPalette(source)])];
  const page: PageText = {
    blocks: text ? [{ kind: 'paragraph', text, size: 0, bold: false, column: 0 }] : [],
    text, markdown: text, columns: 1, scanned: false, rotated: 0, order: 'geometric',
  };
  return {
    pageCount: 1,
    ...(title ? { title } : {}),
    async pageToSvg() { throw new Error('HTML layout previews are unavailable. Extracted content is shown in the tabs.'); },
    pageToText: () => page,
    listImages: async () => images,
    listFonts: () => fonts,
    listFontFamilies: () => fontFamilies,
    listVectors: async () => vectors,
    listPalette: () => palette,
    listSwatches: () => swatches,
  };
}
