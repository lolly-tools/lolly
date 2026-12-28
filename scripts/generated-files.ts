// SPDX-License-Identifier: MPL-2.0
/**
 * Carries generated files from the job that builds them to the job that proposes them.
 *
 *   node scripts/generated-files.ts collect <dir> <file>...           copies the files and prints a digest
 *   node scripts/generated-files.ts apply <dir> <digest> <file>...    checks the copy, then writes the files
 *
 * The build job installs packages and holds no credential. The job that holds one installs
 * nothing, so this script uses Node built-ins only. `apply` takes the named files and
 * nothing else: another file, a link, a binary, an oversized file or a changed byte stops
 * the run before a file is written.
 */
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MAX_GENERATED_BYTES = 64 * 1024 * 1024;

function checkedNames(files: readonly string[]): string[] {
  if (!files.length) throw new Error('Name at least one file.');
  for (const file of files) {
    if (file !== posix.normalize(file) || posix.isAbsolute(file) || file.startsWith('..') || file.includes('\\') || file.split('/').includes('.git')) {
      throw new Error(`Not a path inside the repository: ${file}`);
    }
  }
  return [...new Set(files)].sort();
}

function readRegular(root: string, file: string): Buffer {
  const parts = file.split('/');
  for (let depth = 1; depth < parts.length; depth += 1) {
    if (!lstatSync(join(root, ...parts.slice(0, depth))).isDirectory()) throw new Error(`Not a plain folder: ${parts.slice(0, depth).join('/')}`);
  }
  const stat = lstatSync(join(root, file));
  if (!stat.isFile()) throw new Error(`Not a plain file: ${file}`);
  if (stat.size > MAX_GENERATED_BYTES) throw new Error(`Too large: ${file}`);
  return readFileSync(join(root, file));
}

function digestOf(contents: ReadonlyMap<string, Buffer>): string {
  const lines = [...contents].map(([file, bytes]) => `${createHash('sha256').update(bytes).digest('hex')}  ${file}\n`);
  return createHash('sha256').update(lines.join('')).digest('hex');
}

export function collectGenerated(root: string, to: string, files: readonly string[]): string {
  const contents = new Map(checkedNames(files).map((file) => [file, readRegular(root, file)]));
  for (const [file, bytes] of contents) {
    mkdirSync(dirname(join(to, file)), { recursive: true });
    writeFileSync(join(to, file), bytes, { flag: 'wx' });
  }
  return digestOf(contents);
}

export function applyGenerated(root: string, from: string, digest: string, files: readonly string[]): void {
  const names = checkedNames(files);
  const found = readdirSync(from, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => posix.relative(from, posix.join(entry.parentPath, entry.name)));
  const extra = found.filter((file) => !names.includes(file));
  if (extra.length) throw new Error(`Unexpected files: ${extra.join(', ')}`);
  const contents = new Map(names.map((file) => [file, readRegular(from, file)]));
  if (!/^[0-9a-f]{64}$/.test(digest) || digestOf(contents) !== digest) throw new Error('The files do not match their digest.');
  for (const [file, bytes] of contents) {
    if (bytes.includes(0)) throw new Error(`Not a text file: ${file}`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (file.endsWith('.json')) JSON.parse(text);
    readRegular(root, file); // the repository already holds this file, as a plain file
  }
  for (const [file, bytes] of contents) writeFileSync(join(root, file), bytes);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [mode, folder = '', ...rest] = process.argv.slice(2);
  if (mode === 'collect' && folder) console.log(collectGenerated(process.cwd(), resolve(folder), rest));
  else if (mode === 'apply' && folder) applyGenerated(process.cwd(), resolve(folder), rest[0] ?? '', rest.slice(1));
  else throw new Error('Usage: generated-files.ts collect <dir> <file>... | apply <dir> <digest> <file>...');
}
