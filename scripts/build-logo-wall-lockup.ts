// SPDX-License-Identifier: MPL-2.0
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = resolve(root, 'community/logo-wall/hooks.js');
const start = '// BEGIN GENERATED LOCKUP SOLVER';
const end = '// END GENERATED LOCKUP SOLVER';

/** Ship the engine solver as hook data, with no runtime import or host extension. */
export async function buildLogoWallLockup(): Promise<string> {
  const current = await readFile(file, 'utf8');
  const compiled = await build({
    absWorkingDir: root, entryPoints: ['engine/src/lockup.ts'], bundle: true, write: false,
    format: 'iife', globalName: 'LollyLockup', platform: 'neutral', target: 'es2022',
    minify: true, legalComments: 'none',
  });
  const generated = `${start}\n// Generated from engine/src/lockup.ts by node scripts/build-logo-wall-lockup.ts.\n${compiled.outputFiles[0]!.text}${end}\n`;
  const a = current.indexOf(start);
  if (a < 0) return `${current.trimEnd()}\n\n${generated}`;
  const b = current.indexOf(end, a);
  if (b < 0) throw new Error('Unterminated generated lockup solver');
  return current.slice(0, a) + generated + current.slice(b + end.length).replace(/^\n/, '');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const built = await buildLogoWallLockup();
  if (process.argv.includes('--check')) {
    if (await readFile(file, 'utf8') !== built) throw new Error('Run node scripts/build-logo-wall-lockup.ts');
  } else await writeFile(file, built);
}
