// SPDX-License-Identifier: MPL-2.0
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fontFacesFromAssets } from '../../engine/src/font-assets.ts';
import { contentUrlFileExact, type ContentRoots } from '../../packages/node-shell/src/content-roots.ts';
import { fontMetadata } from '../../packages/node-shell/src/font-metadata.ts';

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const checksum = (bytes: Uint8Array): string => `sha256-${createHash('sha256').update(bytes).digest('base64')}`;

/** Check declared faces against their files; legacy unlisted files remain usable. */
export async function validatePackFonts(rows: readonly unknown[], roots: ContentRoots): Promise<{ errors: string[]; warnings: string[] }> {
  const errors: string[] = [], warnings: string[] = [];
  const { faces, refused } = fontFacesFromAssets(rows);
  for (const item of refused) {
    const id = record(item.row) ? String(item.row.id ?? '') : '';
    const field = ['family', 'weight', 'style', 'licenceFile'].includes(item.reason) ? `meta.${item.reason}` : item.reason;
    errors.push(`[asset ${id}] ${field}: invalid font row`);
  }
  const covered = new Set<string>();
  for (const row of rows) if (record(row) && Array.isArray(row.formats)) {
    for (const format of row.formats) if (record(format) && typeof format.url === 'string') {
      const file = contentUrlFileExact(format.url, roots);
      if (file) covered.add(resolve(file));
    }
  }
  for (const face of faces) {
    const where = `[asset ${face.id}]`;
    const file = contentUrlFileExact(face.url, roots);
    if (!file) errors.push(`${where} formats[0].url: missing file ${face.url}`);
    else {
      try {
        const bytes = new Uint8Array(readFileSync(file));
        const meta = await fontMetadata(bytes);
        for (const field of ['family', 'weight', 'style'] as const) {
          if (face[field] !== meta[field]) errors.push(`${where} meta.${field}: ${JSON.stringify(face[field])}; file declares ${JSON.stringify(meta[field])}`);
        }
        if (face.format !== meta.format) errors.push(`${where} formats[0].format: file declares ${meta.format}`);
        if (face.checksum !== checksum(bytes)) errors.push(`${where} formats[0].checksum: does not match file`);
      } catch (error) { errors.push(`${where} formats[0].url: ${error instanceof Error ? error.message : String(error)}`); }
    }
    if (face.licenceFile && !contentUrlFileExact(face.licenceFile, roots)) errors.push(`${where} meta.licenceFile: missing file ${face.licenceFile}`);
    if (!face.license) warnings.push(`${where} license: no licence recorded`);
  }
  const walk = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.(ttf|otf|woff2)$/i.test(entry.name) && !covered.has(resolve(file))) warnings.push(`${file}: no font row covers this file`);
    }
  };
  walk(roots.catalogRoot);
  for (const root of roots.assetRoots) walk(root.dir);
  return { errors, warnings };
}

/** Add files to an existing pack without replacing its tokens or other assets. */
export async function ingestPackFonts(packDir: string, namespace: string, files: readonly string[]): Promise<void> {
  const indexPath = join(packDir, 'catalog/assets/index.json');
  const index = JSON.parse(readFileSync(indexPath, 'utf8')) as { assets: Array<Record<string, unknown>>; generatedAt?: string };
  const prepared: Array<{ row: Record<string, unknown>; bytes: Uint8Array; file: string; notice?: { file: string; bytes: Uint8Array } }> = [];
  for (const source of files) {
    const bytes = new Uint8Array(readFileSync(source));
    const meta = await fontMetadata(bytes);
    const slug = `${meta.family}-${meta.weight}-${meta.style}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const file = `catalog/fonts/${slug}.${meta.format}`;
    const candidates = [`OFL-${meta.family.replace(/ /g, '-')}.txt`, `OFL-${meta.family.replace(/ /g, '')}.txt`, 'OFL.txt', 'LICENSE.txt'];
    const noticePath = candidates.map(name => join(dirname(source), name)).find(path => existsSync(path));
    const notice = noticePath ? { file: `catalog/fonts/${slug}-${basename(noticePath)}`, bytes: new Uint8Array(readFileSync(noticePath)) } : undefined;
    const license = notice && /SIL OPEN FONT LICENSE\s*(?:Version)?\s*1\.1/i.test(new TextDecoder().decode(notice.bytes)) ? 'OFL-1.1' : undefined;
    const row = { id: `${namespace}/font/${slug}`, name: meta.family, type: 'font', version: '1.0.0', tier: 'core',
      formats: [{ format: meta.format, url: `/${file}`, checksum: checksum(bytes), size: bytes.length }],
      meta: { family: meta.family, weight: meta.weight, style: meta.style, ...(notice ? { licenceFile: `/${notice.file}` } : {}) },
      ...(license ? { license } : {}) };
    const { refused } = fontFacesFromAssets([row]);
    if (refused.length) throw new Error(`${source}: meta.${refused[0]!.reason}: invalid font row`);
    const previous = [...index.assets, ...prepared.map(item => item.row)].find(asset => asset.id === row.id);
    if (previous) {
      if (JSON.stringify(previous.formats) === JSON.stringify(row.formats) && JSON.stringify(previous.meta) === JSON.stringify(row.meta)) continue;
      throw new Error(`${row.id}: a different face already uses this id`);
    }
    prepared.push({ row, bytes, file, ...(notice ? { notice } : {}) });
  }
  for (const item of prepared) {
    mkdirSync(dirname(join(packDir, item.file)), { recursive: true });
    writeFileSync(join(packDir, item.file), item.bytes);
    if (item.notice) writeFileSync(join(packDir, item.notice.file), item.notice.bytes);
    index.assets.push(item.row);
  }
  if (prepared.length) {
    index.generatedAt = new Date().toISOString();
    writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
  }
}
