// SPDX-License-Identifier: MPL-2.0
// The pictures of the Tenets page (docs/tenets.md) and the drawings of the same name on /brand/.
//
//   node scripts/build-tenets-art.ts                    the photographs, and the drawings
//   node scripts/build-tenets-art.ts --photos[=a,b]     only the photographs, or the ones named
//
// Every photograph is a Lolly Demo catalog asset cropped in Lolly Design, so each file
// carries Content Credentials that name the photograph it came from.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signDocsArt } from './sign-docs-art.ts';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { verifyC2pa } from '../engine/src/c2pa-verify.ts';
import { TENET_PHOTOS } from '../docs/tenets-photos.ts';

const root = fileURLToPath(new URL('../', import.meta.url));

const photosArg = process.argv.find(a => a.startsWith('--photos'));
const named = photosArg?.split('=')[1]?.split(',');
const queue = TENET_PHOTOS.filter(p => !named || named.includes(p.id));
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let p = queue.shift(); p; p = queue.shift()) {
    // The box is the whole photograph, scaled and moved so the wanted part fills the page.
    const [x, y, across] = p.crop;
    const [width, height] = p.of ?? [2400, 1600];
    const scale = p.w / across;
    const boxes = [{ id: 'photo', kind: 'image', name: 'Photograph', image: `lolly/photos/${p.photo}`, fit: 'cover',
      x: Math.round(-x * scale), y: Math.round(-y * scale), w: Math.round(width * scale), h: Math.round(height * scale) }];
    const output = resolve(root, `docs/figures/tenets-${p.id}.webp`);
    await promisify(execFile)(process.execPath, [resolve(root, 'shells/cli/bin/lolly.ts'), 'design',
      `--input.boxes=${JSON.stringify(boxes)}`, `--width=${p.w}`, `--height=${p.h}`, '--export=webp', `--output=${output}`],
    { cwd: root, env: { ...process.env, LOLLY_PROFILE: 'lolly-demo' } });
    const report = await verifyC2pa(new Uint8Array(readFileSync(output)));
    if (report.state !== 'valid') throw new Error(`No valid Content Credentials: tenets-${p.id}.webp`);
    console.log(`✓  tenets-${p.id}.webp ${Math.round(readFileSync(output).length / 1024)} KB`);
  }
}));
if (photosArg) process.exit(0);

const glyph = (x: number, y: number, w: number, h: number, fontSize: number, fg: string) => ({
  id: 'ampersand', kind: 'text', x, y, w, h, text: '&', fg, bg: 'transparent',
  font: 'SUSE', weight: '650', fontSize, align: 'center', valign: 'middle',
  pad: 0, tracking: 0, lineHeight: 1, fitText: true,
});
const bar = (id: string, x: number, y: number, w: number, h: number, bg: string) => ({
  id, kind: 'box', x, y, w, h, bg, shape: 'rect', radius: 0,
});
// The same brand glyph, colours and rule, composed for each use.
const recipes = {
  print: { width: '480', height: '640', background: '#f4f5ee', boxes: [
    bar('paper', 0, 0, 480, 640, '#f4f5ee'),
    bar('field', 28, 28, 424, 492, '#30ba78'),
    glyph(43, 55, 394, 426, 410, '#0c322c'),
    bar('rule', 28, 548, 424, 4, '#0c322c'),
    bar('signature', 28, 576, 48, 24, '#30ba78'),
  ] },
  screen: { width: '800', height: '450', background: '#30ba78', boxes: [
    bar('canvas', 0, 0, 800, 450, '#30ba78'),
    bar('field', 24, 24, 752, 402, '#0c322c'),
    glyph(358, 10, 380, 422, 410, '#f4f5ee'),
    bar('rule', 64, 90, 230, 4, '#30ba78'),
    bar('signature', 64, 326, 48, 24, '#30ba78'),
  ] },
  vector: { width: '480', height: '480', background: 'transparent', boxes: [
    glyph(35, 2, 410, 424, 410, '#30ba78'),
    bar('rule', 70, 447, 340, 4, '#30ba78'),
  ] },
};
for (const [name, recipe] of Object.entries(recipes)) {
  writeFileSync(resolve(root, `docs/figures/tenets-${name}.inputs.json`), `${JSON.stringify(recipe, null, 2)}\n`);
  writeFileSync(resolve(root, `docs/figures/tenets-${name}.meta.json`), `${JSON.stringify({
    generator: { name: 'Lolly Design', version: '1.27.0' }, source: 'digitalCreation', author: { name: 'Andy Fitzsimon' },
  }, null, 2)}\n`);
}

for (const name of ['print', 'screen', 'vector', 'infinity']) {
  const file = `tenets-${name}`;
  const inputs = JSON.parse(readFileSync(resolve(root, `docs/figures/${file}.inputs.json`), 'utf8'));
  const params = Object.fromEntries(Object.entries(inputs).map(([key, value]) =>
    [key, typeof value === 'string' ? value : JSON.stringify(value)]));
  const output = resolve(root, `docs/figures/${file}.svg`);
  execFileSync(process.execPath, [resolve(root, 'shells/cli/bin/lolly.ts'), 'design',
    ...Object.entries(params).map(([key, value]) => `--${key}=${value}`),
    '--c2pa=off', '--meta=off', '--export=svg', `--output=${output}`],
  { stdio: 'inherit', env: { ...process.env, LOLLY_PROFILE: 'lolly-start' } });
  // The bank rejects URLs in prose too. Normalize the generator description and omit the redundant source URL.
  writeFileSync(output, readFileSync(output, 'utf8').replace(/<desc>Made with https:\/\/lolly\.tools : Design<\/desc>/, '<desc>Made with Lolly Design</desc>').replace(/<dc:source>https:\/\/lolly\.tools\/t\/design<\/dc:source>/, ''));
}

const signed = await signDocsArt();
if (signed.violations.length) throw new Error('Tenets art failed the docs bank checks');
for (const file of ['print.svg', 'screen.svg', 'vector.svg', 'infinity.svg']) {
  const report = await verifyC2pa(new Uint8Array(readFileSync(resolve(root, `docs/figures/tenets-${file}`))));
  if (report.state !== 'valid' || report.author?.name !== 'Andy Fitzsimon') {
    throw new Error(`Tenets export has no valid author credential: ${file}`);
  }
}
