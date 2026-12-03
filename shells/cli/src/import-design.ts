// SPDX-License-Identifier: MPL-2.0
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { unzlibSync } from 'fflate';
import { isBannerbearTemplate, mapBannerbearTemplate } from '../../../engine/src/design-map-bannerbear.ts';
import { mapPsdToDesign } from '../../../engine/src/design-map-psd.ts';
import { sniffLayeredRaster } from '../../../engine/src/media-sniff.ts';
import { packPng } from '../../../engine/src/png.ts';
import { readPsd } from '../../../engine/src/psd.ts';
import { readXcf } from '../../../engine/src/xcf.ts';
import type { InflateFn, LayeredRasterDoc } from '../../../engine/src/raster-layers.ts';
import { writeOut } from './output.ts';
import { usageError } from './exit-codes.ts';

export const IMPORT_HELP = `lolly import <template.psd|template.json> [--output=design.json] [--media=<dir>] [--mapping=mapping.json] [--force]

Turns a design from another file into a Design document on this device. Supports:
  - Photoshop (.psd/.psb) and GIMP (.xcf) templates: writes live text boxes, shapes, paths, fills,
    and placeholder-keyed picture boxes (\`photo:<sha12>\`). Pass \`--media=<dir>\` to write each
    picture layer as \`<dir>/<sha256>.png\` so \`lolly package --asset-dir=<dir>\` can embed them.
  - Bannerbear V5 image templates: the JSON returned by GET /v5/image_templates/{uid}.

With no flags it prints a summary and any import notes, one per line. --json prints the full
result. --output writes the Design JSON. --mapping writes the \`lw render-api\` entry (Bannerbear).
Nothing leaves this device.
`;

const MAX_JSON_BYTES = 32 * 1024 * 1024;
const MAX_RASTER_BYTES = 256 * 1024 * 1024;

const inflate: InflateFn = (bytes, maxOut) => unzlibSync(bytes, { out: new Uint8Array(maxOut) });

async function readLayeredTemplate(bytes: Uint8Array, kind: 'psd' | 'xcf'): Promise<{ doc: LayeredRasterDoc; warnings: string[] }> {
  const warnings: string[] = [];
  const onWarn = (code: string, detail?: string): void => {
    warnings.push(detail ? `${code}: ${detail}` : code);
  };
  if (kind === 'xcf') {
    return { doc: readXcf(bytes, { inflate, onWarn }), warnings };
  }
  return { doc: readPsd(bytes, { inflate, onWarn }), warnings };
}

async function importLayeredCli(
  path: string,
  bytes: Uint8Array,
  kind: 'psd' | 'xcf',
  flags: Record<string, string>,
  asJson: boolean,
): Promise<void> {
  const { doc, warnings } = await readLayeredTemplate(bytes, kind);
  const mediaFiles = new Map<string, { sha256: string; png: Uint8Array; name: string }>();
  const mapped = mapPsdToDesign(doc, {
    imageRef: (layer) => {
      const png = packPng(layer.pixels, { width: layer.width, height: layer.height, channels: 4 });
      const sha256 = createHash('sha256').update(png).digest('hex');
      const key = `photo:${sha256.slice(0, 12)}`;
      if (!mediaFiles.has(sha256)) mediaFiles.set(sha256, { sha256, png, name: layer.name });
      return key;
    },
  });

  const report = [...warnings, ...mapped.report];
  const force = Boolean(flags.force && flags.force !== '0' && flags.force !== 'false');
  const writeFlag = force ? 'w' : 'wx';

  const mediaWritten: Array<{ key: string; sha256: string; file: string; bytes: number }> = [];
  if (flags.media) {
    await mkdir(flags.media, { recursive: true });
    for (const item of mediaFiles.values()) {
      const outPath = join(flags.media, `${item.sha256}.png`);
      await writeFile(outPath, item.png);
      mediaWritten.push({
        key: `photo:${item.sha256.slice(0, 12)}`,
        sha256: item.sha256,
        file: outPath,
        bytes: item.png.length,
      });
    }
  }

  const designDoc = {
    width: mapped.width,
    height: mapped.height,
    background: mapped.background,
    boxes: mapped.boxes,
    report,
  };
  if (flags.output) {
    await writeFile(flags.output, `${JSON.stringify(designDoc, null, 2)}\n`, { flag: writeFlag });
  }
  if (asJson) {
    await writeOut(`${JSON.stringify({ ...designDoc, media: mediaWritten }, null, 2)}\n`);
    return;
  }
  const textCount = mapped.boxes.filter((b) => b.kind === 'text').length;
  const imageCount = mapped.boxes.filter((b) => b.kind === 'image').length;
  const shapeCount = mapped.boxes.length - textCount - imageCount;
  await writeOut(
    `${basename(path)}: ${mapped.boxes.length} layers (${textCount} text, ${shapeCount} shapes, ${imageCount} pictures), ${mapped.width} x ${mapped.height} px.\n`,
  );
  if (mediaWritten.length) await writeOut(`Wrote ${mediaWritten.length} picture file(s) to ${flags.media}.\n`);
  for (const note of report) await writeOut(`note: ${note}\n`);
}

export async function importCli(args: string[], flags: Record<string, string>, asJson: boolean): Promise<void> {
  const [path] = args;
  if (!path || args.length !== 1) throw usageError(IMPORT_HELP);
  for (const key of ['output', 'mapping', 'media']) {
    if (flags[key] === '' || flags[key] === '1') throw usageError(`--${key} needs a value: write --${key}=<path>.`, 'MISSING_FLAG_VALUE');
    if (flags[key] === path) throw usageError('Choose a different output path.');
  }
  const info = await stat(path);
  const raw = new Uint8Array(await readFile(path));
  const layeredKind = sniffLayeredRaster(raw);
  if (layeredKind) {
    if (info.size > MAX_RASTER_BYTES) throw new Error('Choose a layered file smaller than 256 MB.');
    await importLayeredCli(path, raw, layeredKind, flags, asJson);
    return;
  }
  if (info.size > MAX_JSON_BYTES) throw new Error('Choose a file smaller than 32 MB.');
  let parsed: unknown;
  try { parsed = JSON.parse(new TextDecoder().decode(raw)); }
  catch { throw new Error('This file is neither a PSD/XCF template nor JSON. lolly import reads Photoshop (.psd/.psb), GIMP (.xcf), or a Bannerbear V5 image template.'); }
  if (!isBannerbearTemplate(parsed)) {
    throw new Error('This is not a Bannerbear V5 image template: it has no `uid` and `config.objects`. Bannerbear V2 and Placid return no design, so those templates are rebuilt against a reference.');
  }
  const result = mapBannerbearTemplate(parsed);
  const force = Boolean(flags.force && flags.force !== '0' && flags.force !== 'false');
  const writeFlag = force ? 'w' : 'wx';
  if (flags.output) await writeFile(flags.output, `${JSON.stringify({ frames: result.frames, report: result.report, fields: result.fields, designTool: result.designTool }, null, 2)}\n`, { flag: writeFlag });
  if (flags.mapping) await writeFile(flags.mapping, `${JSON.stringify({ templates: [result.mapping] }, null, 2)}\n`, { flag: writeFlag });
  if (asJson) { await writeOut(`${JSON.stringify(result, null, 2)}\n`); return; }
  const [frame] = result.frames;
  await writeOut(`${frame!.name}: ${frame!.boxes.length} layers, ${frame!.width} x ${frame!.height} px, ${result.fields.length} editable fields.\n`);
  for (const note of result.report) await writeOut(`${note.kind}: ${note.text}\n`);
}
