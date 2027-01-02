// SPDX-License-Identifier: MPL-2.0
/** Rebuild the optional Street Map polygon operations with pnpm run build:map-cutout. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const pkg = resolve(root, 'node_modules/clipper2-ts');
const licence = readFileSync(resolve(pkg, 'LICENSE'), 'utf8').trim();
const { version } = JSON.parse(readFileSync(resolve(pkg, 'package.json'), 'utf8'));
await build({
  stdin: {
    contents: "export { Clipper64, ClipType, FillRule } from 'clipper2-ts';",
    resolveDir: root,
  },
  outfile: resolve(root, 'community/street-map/lib/cutout.min.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  globalName: 'LollyMapCutout',
  target: 'es2020',
  banner: { js: `/*! clipper2-ts ${version} - Copyright Angus Johnson 2010-2025\n${licence}\n*/` },
});
