// SPDX-License-Identifier: MPL-2.0
/**
 * Sign only the six fixed renditions of the Lolly mark. On a maintainer machine
 * run node scripts/run-private-ca.ts sign-marks, then rebuild both public catalogs.
 * Plain clones can check the artwork and every copy without a signing key.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { embedC2pa } from '../engine/src/c2pa.ts';
import { ENGINE_VERSION } from '../engine/src/version.ts';
import { catalogRenditionSigner } from './catalog-rendition-signer.ts';
import { candyMark, dark, ribbons } from './lib/candy-mark.ts';
import { editableMark } from './lib/editable-candy.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = 'shells/web/public/';
const author = 'Andy Fitzsimon';
const credit = 'Hand crafted by Andy Fitzsimon, permutations built with AI';
const manifest = /<c2pa:manifest>[A-Za-z0-9+/=]+<\/c2pa:manifest>/;
const packs = ['lolly-demo', 'lolly-start'];
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');

function artwork(title: string, svg: string) {
  return svg.replace(
    /^<svg[^>]*>/,
    (tag) =>
      tag.slice(0, -1) +
      ' xmlns:c2pa="http://c2pa.org/manifest">\n<title>' +
      title +
      '</title>\n' +
      '<metadata><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
      '<rdf:Description rdf:about=""><dc:creator>' +
      author +
      '</dc:creator><dc:description>' +
      credit +
      '</dc:description></rdf:Description></rdf:RDF></metadata>\n'
  );
}

function mono(fill: string) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 285.75 285.75">' +
    ribbons
      .map((d, i) => '<path id="ring-' + i + '" fill="' + fill + '" d="' + d + '"/>')
      .join('\n') +
    '</svg>\n'
  );
}

// Keep the reflections stationary and rotate the pigment about the viewBox centre.
function moving(demo: boolean) {
  const period = demo ? 9 : 3;
  const rings = ['.lolly-outer', '.lolly-mid', '.lolly-inner'];
  const motion =
    rings
      .map(
        (selector, i) =>
          selector +
          '{transform-origin:50% 50%;transform-box:view-box;animation:lolly-spin ' +
          period * (i + 1) +
          's linear infinite}'
      )
      .join('') +
    '@keyframes lolly-spin{to{transform:rotate(360deg)}}' +
    (demo
      ? ' @keyframes lolly-tint{0%,100%{filter:hue-rotate(25deg)}50%{filter:hue-rotate(-25deg)}}.lolly-pigment{animation:lolly-tint 9s linear infinite}'
      : '') +
    '@media (prefers-reduced-motion:reduce){' +
    rings.join(',') +
    ',.lolly-pigment{animation:none}}';
  let svg = candyMark().replace('<defs>', '<style>' + motion + '</style><defs>');
  if (demo) {
    const colour = 'var(--brand-primary, #008657)';
    svg = svg
      .replace('<svg ', '<svg width="542" height="542" ')
      .replaceAll('fill="#008657"', 'class="lolly-pigment" fill="' + colour + '"')
      .replace(
        '</defs>',
        '<linearGradient id="field" x2="0" y2="1">' +
          '<stop stop-color="#164e30" style="stop-color:color-mix(in oklab,' +
          colour +
          ',black 30%)"/>' +
          '<stop offset="1" stop-color="#0c2c1b" style="stop-color:color-mix(in oklab,' +
          colour +
          ',black 60%)"/>' +
          '</linearGradient></defs><rect class="lolly-bg-rect" width="100%" height="100%" fill="url(#field)"/>'
      );
  }
  return svg + '\n';
}

const copies = (rel: string) =>
  packs.map((pack) => 'brands/' + pack + '/catalog/assets/lolly/' + rel + '.svg');
const spin = moving(true);
const marks = [
  { title: 'Lolly', svg: moving(false), paths: ['icon.svg', web + 'icon.svg'] },
  {
    title: 'Lolly Mark - Primary',
    svg: editableMark(),
    paths: [
      'icon-primary.svg',
      web + 'icon-primary.svg',
      'docs/form-media/logo-primary.svg',
      'packages/n8n-nodes-lolly/icons/lolly.svg',
      ...copies('logo/primary'),
    ],
  },
  {
    title: 'Lolly Mark - Reverse',
    svg: editableMark(dark),
    paths: ['icon-reverse.svg', web + 'icon-reverse.svg', ...copies('logo/reverse')],
  },
  {
    title: 'Lolly Mark - Mono',
    svg: mono('#000000'),
    paths: ['icon-mono-primary.svg', web + 'brand/mono.svg', ...copies('logo/mono')],
  },
  {
    title: 'Lolly Mark - Mono reverse',
    svg: mono('#ffffff'),
    paths: [
      'icon-mono-reverse.svg',
      web + 'brand/mono-reverse.svg',
      ...copies('logo/mono-reverse'),
    ],
  },
  { title: 'Lolly swirl (animated)', svg: spin, paths: copies('demo/lolly-spin') },
];

const sign = process.argv.includes('--sign');
const signer = sign ? await catalogRenditionSigner(root) : null;
for (const { title, svg, paths } of marks) {
  const source = artwork(title, svg);
  const data = signer
    ? Buffer.from(
        await embedC2pa(new TextEncoder().encode(source), 'svg', {
          ...signer.signing,
          title,
          generatorInfo: { name: 'Lolly', version: ENGINE_VERSION },
          author: { name: author },
          authorship: 'delivered',
          // Publishing opens the unsigned render above. Bind the source before
          // inserting the manifest, so this does not claim the designer signed.
          ingredients: [
            {
              credential: 'none',
              relationship: 'parentOf',
              title: title + ' (vector render)',
              format: 'svg',
              description: credit,
              instanceId: 'urn:sha256:' + createHash('sha256').update(source).digest('hex'),
            },
          ],
          licence: { url: 'https://lolly.tools/brand#mark-terms', attributionName: author, credit },
          rights: 'LicenseRef-Lolly-Marks',
          actions: [{ action: 'c2pa.published', description: credit }],
          aiDisclosure: { modelName: 'OpenAI Codex', oversight: 'prompt_guided' },
        })
      ).toString('utf8')
    : read(paths[0]!);
  if (!manifest.test(data) || data.replace(manifest, '') !== source)
    throw new Error('Stale or unsigned artwork: ' + title);
  for (const path of paths) {
    if (sign) writeFileSync(resolve(root, path), data);
    else if (read(path) !== data) throw new Error('Mismatched mark: ' + path);
  }
  console.log(title, paths.length, 'copies');
}

// The example on /brand is inline, so give it local ids and no file credential.
const page = web + 'brand/index.html';
const html = read(page);
const inline = spin
  .trim()
  .replace('<svg ', '<svg aria-hidden="true" focusable="false" ')
  .replace('width="542" height="542" ', '')
  .replaceAll('id="', 'id="brand-spin-')
  .replaceAll('url(#', 'url(#brand-spin-');
const slot = /<span class="swirl">[\s\S]*?<\/span>/;
if (!slot.test(html)) throw new Error('No brand example');
const refreshed = html.replace(slot, '<span class="swirl">' + inline + '</span>');
if (sign) writeFileSync(resolve(root, page), refreshed);
else if (html !== refreshed) throw new Error('Stale /brand example');
