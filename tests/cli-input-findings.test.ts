// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { InputSpec, InputValue } from '../engine/src/inputs.ts';
import { syntheticInputs } from '../engine/src/inputs.ts';
import { parseDataRows } from '../engine/src/data-import.ts';
import type { ToolManifest } from '../engine/src/loader.ts';
import { parseUrlState, serializeUrlState } from '../engine/src/url-mode.ts';
import { checkRunInputs, reportMissingAssets } from '../shells/cli/src/input-findings.ts';
import { parseArgs } from '../shells/cli/src/args.ts';
import { explicitInputValues } from '../shells/cli/src/run.ts';
import { configureOutput, recordedWarnings, resetOutput } from '../shells/cli/src/output.ts';

// Exercise the CLI's input checkpoint without running hooks, fetching assets or
// exporting. Every manifest is checked, including tools that need a browser.
const community = new URL('../community/', import.meta.url);
const manifests: ToolManifest[] = [];
for (const entry of (await readdir(community, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
  if (!entry.isDirectory()) continue;
  let json: string;
  try { json = await readFile(new URL(`${entry.name}/tool.json`, community), 'utf8'); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
    throw error;
  }
  manifests.push(JSON.parse(json) as ToolManifest);
}
assert.ok(manifests.length, 'the community pack must be present');

function check(manifest: ToolManifest, values: Record<string, unknown>): void {
  resetOutput();
  configureOutput({ quiet: true });
  try {
    checkRunInputs({ ...manifest, inputs: [...manifest.inputs, ...syntheticInputs(manifest)] }, values, () => false);
    assert.deepEqual(recordedWarnings(), []);
  } finally { resetOutput(); }
}

function queryValues(manifest: ToolManifest, values: Record<string, InputValue>): Record<string, InputValue> {
  const query = serializeUrlState(manifest.inputs.filter(input => Object.hasOwn(values, input.id))
    .map(input => ({ ...input, value: values[input.id]! })));
  return parseUrlState(query, manifest).values;
}

function firstValue(field: NonNullable<InputSpec['fields']>[number]): InputValue {
  const value: unknown = field.default;
  if ((typeof value === 'string' && value !== '') || typeof value === 'number' || typeof value === 'boolean') return value;
  if (field.options?.length) return field.options[0]!.value;
  if (field.type === 'number') return field.min ?? 0;
  if (field.type === 'boolean') return false;
  if (field.type === 'asset') return 'lolly/logo/primary';
  if (field.type === 'color') return '#123456';
  return 'Lolly Demo';
}

for (const manifest of manifests) {
  test(`${manifest.id}: manifest defaults have no input findings`, () => {
    const defaults = Object.fromEntries(manifest.inputs.filter(input => input.default !== undefined).map(input => [input.id, input.default!]));
    check(manifest, defaults);
    check(manifest, queryValues(manifest, defaults));
  });
  for (const [index, example] of (manifest.examples ?? []).entries()) {
    test(`${manifest.id}: manifest example ${index + 1} has no input findings`, () => {
      assert.ok(example && typeof example === 'object' && 'values' in example, `${manifest.id}: example ${index + 1} has no values`);
      const values = example.values as Record<string, InputValue>;
      check(manifest, values);
      check(manifest, queryValues(manifest, values));
    });
  }
  for (const input of manifest.inputs) {
    if (input.type === 'blocks') {
      test(`${manifest.id}: --${input.id} compact row with only its first field`, t => {
        const field = input.fields?.[0];
        if (!field) { t.skip(`${manifest.id}.${input.id} has no declared first field`); return; }
        const raw = encodeURIComponent(String(firstValue(field))).replaceAll('~', '%7E');
        check(manifest, parseUrlState(new URLSearchParams([[input.id, raw]]).toString(), manifest).values);
      });
    }
    if (input.type === 'vector') {
      test(`${manifest.id}: --${input.id} leaves other vector parts at their defaults`, t => {
        const field = input.fields?.[0];
        if (!field) { t.skip(`${manifest.id}.${input.id} has no declared first field`); return; }
        const params = new URLSearchParams([[`${input.id}.${field.id}`, String(firstValue(field))]]);
        for (const other of input.fields?.slice(1) ?? []) params.set(`${input.id}.${other.id}`, '');
        check(manifest, parseUrlState(params.toString(), manifest).values);
      });
    }
    if (input.type === 'table') {
      test(`${manifest.id}: --${input.id} accepts short table rows`, () => {
        for (const raw of ['Name,Value~Lolly Demo', '{"columns":["Name","Value"],"rows":[["Lolly Demo"]]}']) {
          check(manifest, parseUrlState(new URLSearchParams([[input.id, raw]]).toString(), manifest).values);
        }
      });
    }
  }
}

// Read the inline inputs in every documented command. File contents and shell
// redirection belong to the CLI's file-loading tests, so no example needs disk data here.
function commandWords(command: string): string[] {
  const words: string[] = [];
  let word = '', quote = '', started = false;
  for (let i = 0; i < command.length; i++) {
    const char = command[i]!;
    if (char === '\\' && quote !== "'") {
      const next = command[++i];
      assert.notEqual(next, undefined, 'unfinished shell escape');
      word += next; started = true;
    } else if (quote) {
      if (char === quote) quote = '';
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char; started = true;
    } else if (char === '<' && word.endsWith('=')) {
      const end = command.indexOf('>', i + 1);
      assert.ok(end > i + 1, 'unfinished documentation placeholder');
      word += command.slice(i + 1, end); started = true; i = end;
    } else if (char === '<' && !started) {
      assert.match(command.slice(i + 1), /^\s*\S+\s*$/, 'input redirection names one file');
      break;
    } else if (/\s/.test(char)) {
      if (started) words.push(word);
      word = ''; started = false;
    } else {
      if (/[|<>;$`]/.test(char)) throw new Error('needs shell expansion, redirection or a placeholder value');
      word += char; started = true;
    }
  }
  assert.equal(quote, '', 'unfinished shell quote');
  if (started) words.push(word);
  return words;
}

test('documentation commands retain inline values around placeholders and input redirection', () => {
  assert.deepEqual(commandWords('lolly run logo-wall --logos-from=<address or folder> --gap=12'),
    ['lolly', 'run', 'logo-wall', '--logos-from=address or folder', '--gap=12']);
  assert.deepEqual(commandWords('lolly run qr-code --inputs=- --url="https://example.com/?x=<value>" < inputs.json'),
    ['lolly', 'run', 'qr-code', '--inputs=-', '--url=https://example.com/?x=<value>']);
  assert.throws(() => commandWords('lolly run qr-code; unexpected'), /shell expansion/);
});

const docs = new URL('../docs/', import.meta.url);
const byId = new Map(manifests.map(manifest => [manifest.id, manifest]));
for (const page of (await readdir(docs)).filter(name => name.endsWith('.md')).sort()) {
  const text = await readFile(new URL(page, docs), 'utf8');
  const snippets = [...text.matchAll(/```[^\n]*\n([\s\S]*?)```|`([^`\n]+)`/g)];
  for (const snippet of snippets) {
    const body = (snippet[1] ?? snippet[2] ?? '').replace(/\\\r?\n\s*/g, ' ');
    for (const match of body.matchAll(/\blolly run ([a-z0-9-]+)\b([^\n]*)/g)) {
      const manifest = byId.get(match[1]!);
      if (!manifest) continue;
      const line = text.slice(0, snippet.index).split('\n').length;
      test(`${manifest.id}: docs/${page}:${line} example ${match.index} has no inline input findings`, () => {
        const args = parseArgs(commandWords(match[0]), { strictValues: true });
        const values = parseUrlState(new URLSearchParams(args.flags).toString(), manifest).values;
        Object.assign(values, explicitInputValues(args.flags, manifest, { rejectUnknown: true }));
        check(manifest, values);
      });
    }
  }
}

test('block omissions and scalar text are validated without changing the values used to render', () => {
  const manifest = manifests.find(item => item.id === 'logo-wall')!;
  const fields = manifest.inputs.find(input => input.id === 'logos')!.fields!;
  const variants: Record<string, unknown>[] = [
    { logos: [{ logo: 'lolly/logo/primary' }] },
    { logos: [{ logo: 'lolly/logo/primary', presence: '', scale: '', opacity: '', filter: '', vectorize: '', tune: '' }] },
    { logos: [{ logo: 'lolly/logo/primary', presence: null, scale: null, vectorize: null }] },
    { logos: [{ logo: 'lolly/logo/primary', opacity: 0, vectorize: false }] },
    parseUrlState('logos=lolly/logo/primary,normal,100,0.5,none,false,true', manifest).values,
    { logos: parseDataRows('logo,scale,opacity,vectorize\nlolly/logo/primary,100,0.5,false', { fields }).rows },
  ];
  for (const values of variants) {
    const original = structuredClone(values);
    check(manifest, values);
    assert.deepEqual(values, original, 'validation must preserve render values and defaults');
  }
  resetOutput(); configureOutput({ quiet: true, strict: true });
  try {
    for (const [key, value] of [['presence', 'unknown'], ['scale', 'no'], ['opacity', '2'], ['vectorize', 'perhaps'], ['unknown', '']]) {
      assert.throws(() => checkRunInputs(manifest, { logos: [{ logo: 'lolly/logo/primary', [key!]: value }] }, () => false),
        error => error instanceof Error && error.message.includes(`--logos.0.${key}:`) && !error.message.includes('From Lolly'));
    }
  } finally { resetOutput(); }
});

test('missing pictures form a complete list with a closing line only in warning mode', () => {
  const assets = [{ inputId: 'logos.0.logo', id: 'northwind/one' }, { inputId: 'logos.1.logo', id: 'northwind/two' }];
  const lines = assets.map(asset => `--${asset.inputId}: "${asset.id}" could not be found. Use an available asset id, picture URL or readable local picture path.`);
  resetOutput(); configureOutput({ quiet: true });
  try {
    reportMissingAssets(assets, () => false);
    assert.deepEqual(recordedWarnings().map(item => item.message), [[...lines, 'From Lolly 1.5 this stops the run.'].join('\n')]);
    configureOutput({ strict: true });
    assert.throws(() => reportMissingAssets(assets, () => false), error => error instanceof Error && error.message === lines.join('\n'));
  } finally { resetOutput(); }
});
