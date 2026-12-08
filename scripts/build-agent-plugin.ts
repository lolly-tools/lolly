// SPDX-License-Identifier: MPL-2.0
import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { zipSync } from 'fflate';

type Target = 'chatgpt' | 'claude' | 'gemini' | 'codex' | 'copilot';
const TARGETS: readonly Target[] = ['chatgpt', 'claude', 'gemini', 'codex', 'copilot'];

const root = path.resolve(import.meta.dirname, '..');

async function walkFiles(dir: string, base = dir): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir)) {
    const abs = path.join(dir, entry);
    const info = await stat(abs);
    if (info.isDirectory()) out.push(...(await walkFiles(abs, base)));
    else out.push(path.relative(base, abs).split(path.sep).join('/'));
  }
  return out.sort();
}

async function packTarget(target: Target, explicitOut?: string): Promise<string> {
  const files: Record<string, Uint8Array> = {};
  if (target === 'chatgpt') {
    const source = path.join(root, 'integrations/chatgpt');
    const manifest = JSON.parse(await readFile(path.join(source, '.codex-plugin/plugin.json'), 'utf8')) as { version: string };
    for (const name of ['.codex-plugin/plugin.json', '.mcp.json', 'README.md']) {
      files[name] = new Uint8Array(await readFile(path.join(source, name)));
    }
    files['assets/icon.png'] = new Uint8Array(await readFile(path.join(root, 'shells/web/public/icons/icon-512.png')));
    const output = path.resolve(explicitOut || path.join(root, 'plans', `lolly-plugin-${manifest.version}.zip`));
    await mkdir(path.dirname(output), { recursive: true });
    await writeFile(output, zipSync(files, { level: 9 }));
    return output;
  }

  const manifestRel: Record<Exclude<Target, 'chatgpt'>, string> = {
    claude: '.claude-plugin/plugin.json',
    gemini: 'gemini-extension.json',
    codex: 'plugin.json',
    copilot: 'manifest.json',
  };
  const source = path.join(root, 'integrations', target, 'lolly');
  const manifest = JSON.parse(await readFile(path.join(source, manifestRel[target]), 'utf8')) as { version: string };
  for (const rel of await walkFiles(source)) {
    files[rel] = new Uint8Array(await readFile(path.join(source, rel)));
  }
  const output = path.resolve(explicitOut || path.join(root, 'plans', `lolly-${target}-${manifest.version}.zip`));
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, zipSync(files, { level: 9 }));
  return output;
}

const args = process.argv.slice(2);
const targetArg = args.find((arg) => arg.startsWith('--target='))?.slice('--target='.length) ?? 'chatgpt';
const positionalOut = args.find((arg) => !arg.startsWith('--'));

if (targetArg === 'all') {
  if (positionalOut) throw new Error('Cannot combine --target=all with a single output file path.');
  for (const target of TARGETS) {
    const written = await packTarget(target);
    console.log(`Plugin draft (${target}): ${written}`);
  }
} else if ((TARGETS as readonly string[]).includes(targetArg)) {
  const written = await packTarget(targetArg as Target, positionalOut);
  console.log(`Plugin draft: ${written}`);
} else {
  throw new Error(`Unknown --target=${targetArg}. Expected one of: ${TARGETS.join(', ')}, all.`);
}
