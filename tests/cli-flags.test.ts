// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import type { ToolManifest } from '../engine/src/loader.ts';
import { toolFile } from '../packages/node-shell/src/content-roots.ts';
import { parseArgs } from '../shells/cli/src/args.ts';
import { checkRunFlags, CLI_FLAGS, explicitInputValues, exportFailure, shadowedInputs, showToolInputsCli } from '../shells/cli/src/run.ts';
import { checkRunInputs } from '../shells/cli/src/input-findings.ts';
import { RESERVED, parseUrlState } from '../engine/src/url-mode.ts';
import { configureOutput, recordedWarnings, resetOutput } from '../shells/cli/src/output.ts';
import { RenderTierStartupError } from '../packages/node-shell/src/render-startup.ts';
import { ResvgRefusedError } from '../packages/node-shell/src/resvg-admission.ts';
import { lowerDesignDocument } from '../shells/cli/src/authoring.ts';
import { expandDesignAuthoringDocument } from '../engine/src/design-authoring.ts';

const community = join(import.meta.dirname, '..', 'community');
const manifests: ToolManifest[] = [];
for (const dir of await readdir(community, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  // A profile may leave a community tool out (`exclude` in profiles.json); the terminal cannot describe one.
  try { if (!toolFile(dir.name, 'tool.json')) continue; } catch { continue; }
  try { manifests.push(JSON.parse(await readFile(join(community, dir.name, 'tool.json'), 'utf8')) as ToolManifest); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
}

async function describe(id: string, json = false): Promise<string> {
  const write = process.stdout.write;
  let text = '';
  process.stdout.write = ((chunk: unknown, ...rest: unknown[]) => {
    if (typeof chunk !== 'string') return write.call(process.stdout, chunk as Uint8Array);
    text += chunk;
    const callback = rest.at(-1);
    if (typeof callback === 'function') callback();
    return true;
  }) as typeof process.stdout.write;
  try { await showToolInputsCli(id, { json }); return text; }
  finally { process.stdout.write = write; }
}

// Parse the shell quoting printed by describe, including a quoted apostrophe.
function words(command: string): string[] {
  const tokens: string[] = [];
  const pattern = /(?:[^\s'"\\]+|'[^']*'|"(?:\\.|[^"\\])*"|\\.)+/g;
  for (const token of command.match(pattern) ?? []) {
    tokens.push(token.replace(/'([^']*)'|"((?:\\.|[^"\\])*)"|\\(.)/g,
      (_all, single: string | undefined, double: string | undefined, escaped: string | undefined) => single ?? double?.replace(/\\(.)/g, '$1') ?? escaped ?? ''));
  }
  return tokens;
}

test('every community input collision is reported and describe JSON gives its usable flag', async () => {
  assert.ok(manifests.length > 50);
  for (const manifest of manifests) {
    resetOutput(); configureOutput({ quiet: true });
    const json = await describe(manifest.id, true);
    const described = (JSON.parse(json.slice(json.indexOf('{\n' + ' '.repeat(2) + '"schemaVersion"'))) as { result: { inputs: Array<{ id: string; flag: string; shadowedByReservedParam?: boolean }> } }).result;
    for (const input of manifest.inputs) {
      const keys = [input.id, ...(input.urlKey ? [input.urlKey] : [])];
      const collisions = keys.filter(key => RESERVED.has(key) || CLI_FLAGS.has(key));
      assert.deepEqual(shadowedInputs(Object.fromEntries(keys.map(key => [key, '1'])), manifest), collisions, `${manifest.id}.${input.id}`);
      const row = described.inputs.find(row => row.id === input.id)!;
      assert.equal(row.flag, `--${collisions.length ? 'input.' : ''}${input.id}=`, `${manifest.id}.${input.id}`);
      if (collisions.length) assert.equal(row.shadowedByReservedParam, true);
    }
  }
});

test('every sample command printed by describe passes the render flag checker', async () => {
  for (const manifest of manifests) {
    resetOutput(); configureOutput({ quiet: true });
    const text = await describe(manifest.id);
    const samples = [...text.matchAll(/^ {2}(lolly [\s\S]*?)\n\nInputs:/gm)].map(match => match[1]!);
    assert.ok(samples.length, manifest.id);
    for (const sample of samples) {
      const parsed = parseArgs(words(sample.trim()).slice(1));
      assert.equal(parsed.positionals[0], manifest.id);
      assert.doesNotThrow(() => checkRunFlags(parsed.flags, manifest, { reject: true }), sample);
      const values = { ...parseUrlState(new URLSearchParams(parsed.flags).toString(), manifest).values, ...explicitInputValues(parsed.flags, manifest, { rejectUnknown: true }) };
      checkRunInputs(manifest, values, () => false);
      assert.deepEqual(recordedWarnings(), [], sample);
    }
  }
});

test('text is checked against the loaded tool and the suggested input spelling preserves the value', () => {
  const manifest = manifests.find(manifest => manifest.id === 'wordmark')!;
  assert.throws(() => checkRunFlags({ text: 'Wordmark' }, manifest), /lolly wordmark --input.text=Wordmark/);
  const value = "Northwind's $title `literal`";
  let command = '';
  try { checkRunFlags({ text: value }, manifest); }
  catch (error) { command = /Use (lolly .*?) to set the input/.exec((error as Error).message)![1]!; }
  const parsed = parseArgs(words(command).slice(1));
  assert.equal(explicitInputValues(parsed.flags, manifest).text, value);
  assert.equal(checkRunFlags({ text: 'live', 'input.text': value }, manifest), 'live');
});

test('CLI field length refusals omit the app preservation sentence', async () => {
  const doc = JSON.parse(await readFile(new URL('./fixtures/author/fields.json', import.meta.url), 'utf8'));
  const fields = { place: 'A'.repeat(41) };
  assert.throws(() => expandDesignAuthoringDocument(doc, { fields }), /The full value has been kept/);
  await assert.rejects(lowerDesignDocument(doc, { fields }), error => {
    assert.match((error as Error).message, /up to 40 characters/);
    assert.doesNotMatch((error as Error).message, /The full value has been kept/);
    return true;
  });
});


test('the wordmark sample runs through the real binary and writes its advertised file', async () => {
  const output = await describe('wordmark');
  const command = /^ {2}(lolly .*wordmark\.svg)$/m.exec(output)![1]!;
  const args = words(command).slice(1);
  const dir = await mkdtemp(join(tmpdir(), 'lolly-describe-sample-'));
  try {
    const result = await new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
      const child = spawn(process.execPath, [join(import.meta.dirname, '..', 'shells/cli/bin/lolly.ts'), ...args], {
        cwd: dir, env: { ...process.env, LOLLY_ROOT: join(import.meta.dirname, '..'), LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, 'state') },
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      let stderr = '';
      child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
      child.on('error', reject);
      child.on('close', code => resolve({ code, stderr }));
    });
    assert.equal(result.code, 0, result.stderr);
    assert.match(await readFile(join(dir, 'wordmark.svg'), 'utf8'), /<svg/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});


test('a startup error keeps its kind through the CLI export refusal', () => {
  const failure = new RenderTierStartupError(75_000, 2);
  const refused = new ResvgRefusedError([{ code: 'unmeasured', reason: 'this tool has no measured browser-free render' }]);
  assert.equal(exportFailure('png', failure, refused), failure);
  assert.doesNotMatch(failure.message, /install-browser|install a browser/);
});

test('a render tier that is installed and did not start exits 3, as other "not here, not now" cases do', async () => {
  const { exitCodeFor, EXIT } = await import('../shells/cli/src/exit-codes.ts');
  const { RenderTierStartupError } = await import('../packages/node-shell/src/render-startup.ts');
  assert.equal(exitCodeFor(new RenderTierStartupError(30_000, 2, new Error('timed out'))), EXIT.UNAVAILABLE_HERE);
  assert.equal(EXIT.UNAVAILABLE_HERE, 3);
});
