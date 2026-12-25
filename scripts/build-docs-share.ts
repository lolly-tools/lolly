// SPDX-License-Identifier: MPL-2.0
// Run from the repository root with the Playwright Chromium shell installed.
// Keep headlines in the translated HTML. The artwork works across languages.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SHARE_ART } from '../docs/discovery-images.ts';
import { createSvgRasterizer } from './lib/rasterize-svg-browser.ts';
import { stampBitmap } from './lib/stamp-media.ts';

function image(file: string, x: number, y: number, w: number, h: number): string {
  const data = readFileSync(resolve('docs', file)).toString('base64');
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/svg+xml;base64,${data}"/>`;
}

function card(slug: keyof typeof SHARE_ART): string {
  const work = slug === 'work-status';
  const field = work ? '#e3edff' : '#eef7de';
  const logo = image('form-media/logo-horizontal.svg', 86, work ? 193 : 230, 346, 152);
  const word = work ? '<text x="90" y="431" font-family="SUSE,sans-serif" font-size="88" font-weight="500" fill="#09141a">Work</text>' : '';
  const art = {
    index: () => image('form-media/form-0.svg', 492, -14, 658, 658),
    quickstart: () => image('form-media/lab1376.svg', 485, 52, 1024, 682),
    'work-status': () => image('form-media/console.svg', 488, 64, 962, 639),
    'what-is-lolly': () => image('shots/aud-gallery-landscape.svg', 468, 40, 1192, 745),
  }[slug]();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <rect width="1200" height="630" fill="${field}"/>${logo}${word}
    <clipPath id="screen"><rect x="485" y="62" width="1150" height="770" rx="26"/></clipPath>
    ${slug === 'index' ? art : `<g clip-path="url(#screen)">${art}</g>`}
  </svg>`;
}

const rasterizer = await createSvgRasterizer(process.cwd());
try {
  mkdirSync('docs/share', { recursive: true });
  for (const id of Object.keys(SHARE_ART) as Array<keyof typeof SHARE_ART>) {
    const bytes = await rasterizer.rasterize(card(id), { width: 1200, height: 630 });
    const png = await stampBitmap(new Uint8Array(bytes), 'png', { id, name: SHARE_ART[id] }, { omitOpaqueAlpha: true });
    writeFileSync(`docs/share/${id}.png`, png);
  }
} finally {
  await rasterizer.close();
}
