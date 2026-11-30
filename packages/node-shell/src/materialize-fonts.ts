// SPDX-License-Identifier: MPL-2.0
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fontRedistribution } from '../../../engine/src/font-assets.ts';

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function deliveryPath(url: unknown): string | null {
  if (typeof url !== 'string' || !/^\/(catalog|tools)\//.test(url)) return null;
  const path = decodeURIComponent(url.slice(1).split(/[?#]/)[0]!);
  if (!path || path.split(/[\\/]/).some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Cannot hold a font at an invalid delivery path: ${url}`);
  }
  return path;
}

/** Only delivery copies change. Open-only indexes retain their original bytes. */
export function holdPublicFonts(dest: string, sharedRoots: readonly string[]): void {
  const catalogOut = join(dest, 'catalog');
  const indexes = ['assets/index.json', ...sharedRoots.map(name => `packs/${name}/index.json`)]
    .map(path => join(catalogOut, path)).filter(existsSync)
    .map(path => ({ path, index: JSON.parse(readFileSync(path, 'utf8')) as { assets?: unknown[] } }));
  const held = new Set<string>();
  const paths = new Set<string>();
  const reported = new Set<string>();
  for (const { index } of indexes) for (const row of index.assets ?? []) {
    if (!record(row) || row.type !== 'font') continue;
    const gate = fontRedistribution(row);
    if (gate.travels) continue;
    const id = String(row.id);
    const formats = Array.isArray(row.formats) ? row.formats : [];
    const urls = formats.flatMap(format => record(format) && typeof format.url === 'string' ? [format.url] : []);
    if (!reported.has(id)) {
      console.warn(`Font ${id}: ${gate.unrecorded ? 'included with warning' : 'held from public build'}; ${gate.reason}; ${urls.join(', ')}`);
      reported.add(id);
    }
    if (gate.unrecorded) continue;
    held.add(id);
    for (const format of formats) {
      const path = record(format) ? deliveryPath(format.url) : null;
      if (path) paths.add(path);
    }
  }
  for (const path of paths) rmSync(join(dest, path), { force: true });
  for (const { path, index } of indexes) {
    if (!index.assets?.some(row => record(row) && held.has(String(row.id)))) continue;
    writeFileSync(path, JSON.stringify({ ...index, assets: index.assets.filter(row => !record(row) || !held.has(String(row.id))) }, null, 2) + '\n');
  }
}
