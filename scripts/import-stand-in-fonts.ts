#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/** Build the stand-in fonts in community/stand-in-fonts from pinned upstream files.
 *
 *    node scripts/import-stand-in-fonts.ts [--source=dir] [--write] [--check]
 *
 *  A design system that asks for Arial, Helvetica, Times New Roman or Courier New and has
 *  no font file for the family draws its words in an open face with the same letter
 *  widths (plan 376, decision D5), so the preview, a PNG and a PDF show the same letters
 *  on every machine. Each face's row lists the families it stands in for (`standsInFor`).
 *  The faces are Arimo, Tinos and Cousine at the commits pinned in
 *  scripts/data/stand-in-fonts.json. Fetch them once with git, so the commit hash is the
 *  content identity, into dist/ (never committed):
 *
 *    git clone --filter=blob:none --no-checkout https://github.com/google/fonts.git dist/stand-in-font-sources/gf
 *    git -C dist/stand-in-font-sources/gf sparse-checkout set --no-cone /ofl/arimo/ /ofl/tinos/ /ofl/cousine/
 *    git -C dist/stand-in-font-sources/gf checkout <sources.gf.commit>
 *
 *  and the Tinos licence text, which google/fonts does not carry at that commit:
 *
 *    git clone --filter=blob:none --no-checkout https://github.com/googlefonts/tinos.git dist/stand-in-font-sources/tinos
 *    git -C dist/stand-in-font-sources/tinos sparse-checkout set --no-cone /OFL.txt
 *    git -C dist/stand-in-font-sources/tinos checkout <sources.tinos.commit>
 *
 *  Each file must match its pinned sha256 and size, and its own name table must state the
 *  SIL Open Font License 1.1, or nothing is written. Each font is converted to WOFF2 with
 *  the pinned woff2-encoder; its outlines are not changed. `--write` writes the fonts, one
 *  licence text per family and index.json; `--check` builds in memory and fails when a
 *  committed file differs. With neither, it prints what it would write. Run
 *  `pnpm run build:catalog:all` after `--write` so the catalog dates and checksums follow.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fontFacesFromAssets } from '../engine/src/font-assets.ts';
import { fontMetadata } from '../packages/node-shell/src/font-metadata.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'community/stand-in-fonts');
const URL_PREFIX = '/catalog/packs/stand-in-fonts/';
const PINS = join(ROOT, 'scripts/data/stand-in-fonts.json');
const OFL_URL = 'https://openfontlicense.org/open-font-license-official-text/';

interface FilePin { id: string; file: string; source: string; path: string; sha256: string; bytes: number }
interface FamilyPin {
  family: string; project: string; standsInFor: string[];
  licence: { source: string; path: string; sha256: string };
  files: FilePin[];
}
interface Pins {
  sources: Record<string, { repository: string; commit: string }>;
  families: FamilyPin[];
}

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const WRITE = args.includes('--write');
const CHECK = args.includes('--check');
const SOURCE = resolve(flag('source') ?? join(ROOT, 'dist/stand-in-font-sources'));

const sha256Hex = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const sri = (bytes: Uint8Array): string => `sha256-${createHash('sha256').update(bytes).digest('base64')}`;

/** The English (Windows, US) strings of a TrueType font's name table, by name id. */
function nameTable(font: Uint8Array): Map<number, string> {
  const dv = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const out = new Map<number, string>();
  let table = -1;
  for (let i = 0; i < dv.getUint16(4); i++) {
    const record = 12 + i * 16;
    if (String.fromCharCode(...font.subarray(record, record + 4)) === 'name') table = dv.getUint32(record + 8);
  }
  if (table < 0) return out;
  const strings = table + dv.getUint16(table + 4);
  for (let i = 0; i < dv.getUint16(table + 2); i++) {
    const r = table + 6 + i * 12;
    if (dv.getUint16(r) !== 3 || dv.getUint16(r + 2) !== 1 || dv.getUint16(r + 4) !== 0x409) continue;
    const length = dv.getUint16(r + 8), offset = strings + dv.getUint16(r + 10);
    let text = '';
    for (let k = 0; k + 1 < length; k += 2) text += String.fromCharCode(dv.getUint16(offset + k));
    out.set(dv.getUint16(r + 6), text);
  }
  return out;
}

/** `Version 1.341; ttfautohint (...)` → `1.341.0`, the catalog's version grammar. */
function catalogVersion(name: string): string {
  const match = /(\d+)\.(\d+)/.exec(name);
  if (!match) throw new Error(`no version in "${name}"`);
  return `${Number(match[1])}.${Number(match[2])}.0`;
}

/** `Arial and Helvetica` (or `Arial or Helvetica`), `Times New Roman`. */
const listed = (names: readonly string[], word = 'and'): string => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`;

async function main(): Promise<void> {
  const pins = JSON.parse(await readFile(PINS, 'utf8')) as Pins;
  if (!existsSync(SOURCE)) throw new Error(`No upstream checkout at ${SOURCE}. See this script's header for the git commands.`);
  const woff2 = (await import('woff2-encoder')) as { compress(b: Uint8Array): Promise<Uint8Array> };
  const files = new Map<string, Uint8Array>();
  const assets: Array<Record<string, unknown>> = [];
  const report: string[] = [];

  for (const family of pins.families) {
    const licence = await readFile(join(SOURCE, family.licence.source, family.licence.path));
    if (sha256Hex(licence) !== family.licence.sha256) throw new Error(`${family.licence.path}: does not match its pin (sha256 ${sha256Hex(licence)})`);
    if (!/SIL Open Font License, Version 1\.1/.test(licence.toString('utf8'))) throw new Error(`${family.licence.path}: is not the SIL Open Font License 1.1`);
    const licenceFile = `OFL-${family.family.toLowerCase()}.txt`;
    files.set(licenceFile, new Uint8Array(licence));

    for (const pin of family.files) {
      const source = pins.sources[pin.source];
      if (!source) throw new Error(`${pin.id}: no source "${pin.source}"`);
      const font = new Uint8Array(await readFile(join(SOURCE, pin.source, pin.path)));
      if (sha256Hex(font) !== pin.sha256 || font.length !== pin.bytes) throw new Error(`${pin.path}: does not match its pin (sha256 ${sha256Hex(font)}, ${font.length} bytes)`);
      // The licence is read from the file itself as well as from its notice.
      const names = nameTable(font);
      if (!/SIL Open Font License, Version 1\.1/.test(names.get(13) ?? '')) throw new Error(`${pin.path}: its name table does not state the SIL Open Font License 1.1`);
      const meta = await fontMetadata(font);
      if (meta.family !== family.family) throw new Error(`${pin.path}: the file says it is ${meta.family}, not ${family.family}`);
      const bytes = await woff2.compress(font);
      files.set(pin.file, bytes);
      const fontVersion = (names.get(5) ?? '').replace(/;.*$/, '').trim();
      const copyright = names.get(0) ?? '';
      const sourceUrl = `${source.repository}/blob/${source.commit}/${pin.path}`;
      const row = {
        id: pin.id,
        name: names.get(4) ?? family.family,
        description: `${family.family} ${fontVersion.replace(/^Version\s*/, '')}, an open typeface with the same letter widths as ${listed(family.standsInFor)}. A design system that asks for ${listed(family.standsInFor, 'or')} and has no font file for that family draws its words in this face. Downloaded the first time a document needs it.`,
        type: 'font',
        version: catalogVersion(fontVersion),
        tier: 'on-demand',
        tags: ['stand-in-font'],
        formats: [{ format: 'woff2', url: `${URL_PREFIX}${pin.file}`, checksum: sri(bytes), size: bytes.length }],
        license: 'OFL-1.1',
        attribution: copyright,
        meta: {
          family: meta.family,
          weight: meta.weight,
          style: meta.style,
          licenceFile: `${URL_PREFIX}${licenceFile}`,
          standsInFor: family.standsInFor,
          upstream: { repository: source.repository, commit: source.commit, path: pin.path, sha256: `sha256:${pin.sha256}`, project: family.project },
          changes: 'Converted to WOFF2. Outlines unchanged.',
        },
        rights: {
          works: [{
            id: pin.id,
            title: `${names.get(4) ?? family.family} ${fontVersion.replace(/^Version\s*/, '')}`,
            creators: [{ name: `The ${family.family} Project Authors`, role: 'creator' }],
            sourceUrl,
            revision: source.commit,
            rights: [{
              assertedBy: 'catalog',
              declaration: 'OFL-1.1',
              evidence: 'notice-file',
              expression: 'OFL-1.1',
              status: 'parsed',
              textHash: `sha256:${family.licence.sha256}`,
              url: OFL_URL,
              version: '1.1',
            }],
          }],
        },
      };
      const refused = fontFacesFromAssets([row]).refused;
      if (refused.length) throw new Error(`${pin.id}: ${refused[0]!.reason}: the row is not a valid font row`);
      assets.push(row);
      report.push(`${pin.file.padEnd(24)} ${String(bytes.length).padStart(8)} B woff2  ${String(font.length).padStart(8)} B sfnt  ${meta.family} ${meta.weight} ${meta.style}`);
    }
  }

  const index = {
    $comment: 'GENERATED by scripts/import-stand-in-fonts.ts from scripts/data/stand-in-fonts.json; do not edit by hand. A shared asset root (profiles.json `assets`) served from /catalog/packs/stand-in-fonts/ on every profile. Each entry is one face of an open typeface with the same letter widths as a common system family; meta.standsInFor lists the families it draws when a design system has no font file for them (plan 376). A design system\'s own stand-in, and any file for the family itself, comes first. Nothing here downloads until a document uses one of those families.',
    version: 1,
    assets,
  };
  files.set('index.json', new TextEncoder().encode(`${JSON.stringify(index, null, 2)}\n`));

  console.log(report.join('\n'));
  if (CHECK) {
    let stale = 0;
    for (const [name, bytes] of files) {
      if (name === 'index.json') continue; // build:catalog stamps dates into it; the files are the contract
      const path = join(OUT_DIR, name);
      const committed = existsSync(path) ? new Uint8Array(await readFile(path)) : null;
      if (!committed || sha256Hex(committed) !== sha256Hex(bytes)) { stale++; console.error(`stale: ${name}`); }
    }
    if (stale) process.exit(1);
    console.log('community/stand-in-fonts matches a fresh build.');
    return;
  }
  if (!WRITE) { console.log('(dry run: pass --write to write community/stand-in-fonts)'); return; }
  await mkdir(OUT_DIR, { recursive: true });
  for (const [name, bytes] of files) await writeFile(join(OUT_DIR, name), bytes);
  console.log(`wrote ${files.size} files to ${OUT_DIR}`);
}

await main();
