// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly_scaffold_tool`, `lolly_check_tool` and `lolly_make_tool` driven through
 * dispatch() as a transport would: every scaffold passes the check, a broken tool
 * comes back as findings with no file, a sound one comes back as a `.lolly` the
 * command line draws exactly as it draws the folder, and the limits, the name rules
 * and the hook rules hold. Every structured result validates against its outputSchema.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { bundledToolFiles, readLollyFile } from '@lolly-tools/node-shell/lolly-file';
import { dispatch } from '../src/server.ts';
import type { JsonRpcResponse } from '../src/protocol.ts';
import {
  CHECK_TOOL_OUTPUT_SCHEMA, MAKE_TOOL_LIMITS, MAKE_TOOL_OUTPUT_SCHEMA, SCAFFOLD_TOOL_OUTPUT_SCHEMA,
  callCheckTool, callMakeTool, networkReach, runsToolHooks,
} from '../src/make-tool.ts';
import { TOOL_SCAFFOLD_KINDS } from '../src/tool-scaffolds.ts';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const FIXTURES = join(ROOT, 'tests/fixtures/tool-authoring');
const CLI = join(ROOT, 'shells/cli/bin/lolly.ts');

interface Block { type: string; text?: string; resource?: { uri: string; mimeType: string; blob?: string; text?: string } }
interface Result { content: Block[]; structuredContent: Record<string, unknown>; isError?: boolean }
interface Finding { code: string; severity: string; file?: string; line?: number; message: string; fix: string }
interface Report { ok: boolean; tool: { id: string } | null; counts: { errors: number; warnings: number }; findings: Finding[]; renders: Array<{ name: string; ok: boolean; format: string }> }
interface FileArg { path: string; text?: string; base64?: string }

const ajv = new Ajv({ allErrors: true, strict: false });
const SCHEMAS = {
  lolly_scaffold_tool: ajv.compile(SCAFFOLD_TOOL_OUTPUT_SCHEMA),
  lolly_check_tool: ajv.compile(CHECK_TOOL_OUTPUT_SCHEMA),
  lolly_make_tool: ajv.compile(MAKE_TOOL_OUTPUT_SCHEMA),
};

function valid(name: keyof typeof SCHEMAS, result: Result): Result {
  const validate = SCHEMAS[name];
  assert.ok(validate(result.structuredContent), `${name} structuredContent does not match its outputSchema: ${ajv.errorsText(validate.errors)}`);
  if (!result.isError) assert.deepEqual(JSON.parse(result.content[1]?.text ?? ''), result.structuredContent);
  return result;
}

let nextId = 41_000;
async function call(name: keyof typeof SCHEMAS, args: Record<string, unknown>): Promise<Result> {
  const res = (await dispatch({ jsonrpc: '2.0', id: nextId++, method: 'tools/call', params: { name, arguments: args } })) as JsonRpcResponse;
  assert.ok(res && !res.error, `${name} errored at the protocol level: ${JSON.stringify(res?.error)}`);
  return valid(name, res.result as Result);
}

const report = (result: Result): Report => result.structuredContent.report as Report;
const codes = (result: Result): string[] => report(result).findings.map(f => f.code);
const lollyBlock = (result: Result): Block | undefined => result.content.find(b => b.resource?.mimeType === 'application/vnd.lolly+zip');

function refusedWith(result: Result, code: string): void {
  assert.equal(result.isError, true, `expected ${code}, got ${result.content[0]?.text}`);
  assert.equal((result.structuredContent.error as { code: string }).code, code, result.content[0]?.text ?? '');
}

function fixture(id: string): FileArg[] {
  return ['tool.json', 'template.html', 'hooks.js'].flatMap((path) => {
    try { return [{ path, text: readFileSync(join(FIXTURES, id, path), 'utf8') }]; } catch { return []; }
  });
}

const HELLO = fixture('my-hello-card');
const BADGE = fixture('my-name-badge');
const swap = (files: FileArg[], path: string, edit: (text: string) => string): FileArg[] =>
  files.map(file => (file.path === path ? { path, text: edit(file.text!) } : file));

test('the three tools are advertised, and only the starter files are read-only', async () => {
  const listed = (await dispatch({ jsonrpc: '2.0', id: nextId++, method: 'tools/list' })) as JsonRpcResponse;
  const tools = (listed.result as { tools: Array<{ name: string; annotations?: { readOnlyHint?: boolean } }> }).tools;
  const hint = (name: string) => tools.find(t => t.name === name)?.annotations?.readOnlyHint;
  assert.equal(hint('lolly_scaffold_tool'), true);
  assert.equal(hint('lolly_check_tool'), false, 'the check runs the hooks it is given');
  assert.equal(hint('lolly_make_tool'), false);
});

for (const kind of TOOL_SCAFFOLD_KINDS) {
  test(`the ${kind} scaffold passes the check with no finding and packs`, async () => {
    const started = await call('lolly_scaffold_tool', { kind, name: `Team ${kind}` });
    assert.equal(started.structuredContent.id, `my-team-${kind}`);
    const files = started.structuredContent.files as FileArg[];
    const checked = await call('lolly_check_tool', { files });
    assert.deepEqual(report(checked).findings, []);
    assert.equal(report(checked).ok, true);
    assert.equal(report(checked).renders.length, 2, 'the defaults and the one example are drawn');
    assert.ok(report(checked).renders.every(r => r.ok && r.format === 'svg'));
    const drawings = checked.content.filter(b => b.resource?.mimeType === 'image/svg+xml');
    assert.equal(drawings.length, 2);
    for (const drawing of drawings) assert.match(drawing.resource!.text!, /^(<\?xml[^>]*\?>\s*)?<svg[\s\S]*<\/svg>\s*$/);
    const made = await call('lolly_make_tool', { files });
    assert.equal(made.structuredContent.packaged, true);
  });
}

test('the chart scaffold draws its bars, so its hooks ran, and never in this realm', async () => {
  const started = await call('lolly_scaffold_tool', { kind: 'chart', name: 'Visitors' });
  const files = swap(started.structuredContent.files as FileArg[], 'hooks.js', text => `${text}\nglobalThis.__lollyHookRanHere = true;\n`);
  const checked = await call('lolly_check_tool', { files });
  assert.equal(report(checked).ok, true, JSON.stringify(report(checked).findings));
  assert.equal(checked.structuredContent.hooks, 'strict-thread');
  const svg = checked.content.find(b => b.resource?.mimeType === 'image/svg+xml')!.resource!.text!;
  assert.equal((svg.match(/<rect [^>]*rx="6"/g) ?? []).length, 4, 'one bar per default row');
  assert.equal((globalThis as Record<string, unknown>).__lollyHookRanHere, undefined, 'the hook file was evaluated in the server realm');
});

test('a scaffold id is made from the name, and a name with nothing to keep is refused', async () => {
  const odd = await call('lolly_scaffold_tool', { kind: 'card', name: '  My Café / Menu__proto__ ../x  ' });
  assert.equal(odd.structuredContent.id, 'my-cafe-menu-proto-x');
  refusedWith(await call('lolly_scaffold_tool', { kind: 'card', name: '///' }), 'request.invalid');
  refusedWith(await call('lolly_scaffold_tool', { kind: 'constructor', name: 'A' }), 'request.invalid');
  refusedWith(await call('lolly_scaffold_tool', { kind: 'card', name: 'A', path: '/tmp' }), 'request.invalid');
});

test('a broken tool comes back as findings, each with a code, a file and a fix, and no file', async () => {
  const files = swap(swap(HELLO, 'tool.json', text => text.replace('"version": "1.0.0",', '')), 'template.html', text => text.replace('{{heading}}', '{{heading}} {{missing}}'));
  const checked = await call('lolly_check_tool', { files });
  assert.equal(report(checked).ok, false);
  assert.ok(codes(checked).includes('manifest.schema'), codes(checked).join());
  for (const finding of report(checked).findings) {
    assert.ok(finding.message && finding.fix, 'every finding says what is wrong and what to change');
  }
  assert.deepEqual(report(checked).renders, [], 'a tool with a text error is not drawn');
  const made = await call('lolly_make_tool', { files });
  assert.equal(made.structuredContent.packaged, false);
  assert.equal(report(made).ok, false);
  assert.equal(lollyBlock(made), undefined, 'no package travels with an error');
  assert.equal(made.content.length, 2);
});

test('a missing template and JSON that does not parse are findings, not failures', async () => {
  const noTemplate = await call('lolly_check_tool', { files: HELLO.filter(f => f.path !== 'template.html') });
  assert.ok(codes(noTemplate).includes('files.missing'));
  const badJson = await call('lolly_make_tool', { files: swap(HELLO, 'tool.json', () => '{ "id": ') });
  assert.ok(codes(badJson).includes('manifest.json'));
  assert.equal(badJson.structuredContent.packaged, false);
});

test('an id a catalogue tool holds is refused', async () => {
  const files = swap(HELLO, 'tool.json', text => text.replace('"my-hello-card"', '"qr-code"'));
  const made = await call('lolly_make_tool', { files });
  assert.ok(codes(made).includes('id.catalog'), codes(made).join());
  assert.equal(made.structuredContent.packaged, false);
  assert.equal(lollyBlock(made), undefined);
});

test('a hook that reads document is reported and not run', async () => {
  const files = swap(BADGE, 'hooks.js', text => `globalThis.__lollyDocHookRan = true;\n${text}\nfunction peek() { return document.title; }\n`);
  const checked = await call('lolly_check_tool', { files });
  const realm = report(checked).findings.find(f => f.code === 'hooks.realm');
  assert.ok(realm, codes(checked).join());
  assert.equal(realm.severity, 'error');
  assert.equal(realm.file, 'hooks.js');
  assert.ok((realm.line ?? 0) > 0);
  assert.deepEqual(report(checked).renders, []);
  assert.equal(checked.structuredContent.hooks, 'not-run');
  assert.equal((globalThis as Record<string, unknown>).__lollyDocHookRan, undefined);
  const made = await call('lolly_make_tool', { files });
  assert.equal(made.structuredContent.packaged, false);
});

test('a hosted server reads hooks and does not run them, and says so', async () => {
  const hosted = { LOLLY_MCP_HOSTED: '1' };
  assert.equal(runsToolHooks(hosted), false);
  assert.equal(runsToolHooks({ LOLLY_MCP_TOOL_HOOKS: 'off' }), false);
  assert.equal(runsToolHooks({}), true);
  const files = swap(BADGE, 'hooks.js', text => `globalThis.__lollyHostedHookRan = true;\n${text}`);
  const checked = valid('lolly_check_tool', await callCheckTool({ files }, hosted) as Result);
  const skipped = report(checked).findings.find(f => f.code === 'render.skipped');
  assert.ok(skipped, codes(checked).join());
  assert.equal(skipped.severity, 'warning');
  assert.equal(checked.structuredContent.hooks, 'not-run');
  assert.deepEqual(report(checked).renders, []);
  assert.equal(report(checked).ok, true, 'a warning does not fail the check');
  assert.equal((globalThis as Record<string, unknown>).__lollyHostedHookRan, undefined);
  // The file is still made: the text checks passed, and the result says the hooks were not run.
  const made = valid('lolly_make_tool', await callMakeTool({ files }, hosted) as Result);
  assert.equal(made.structuredContent.packaged, true);
  assert.equal(made.structuredContent.hooks, 'not-run');
  assert.match(made.content[0]!.text!, /hooks were read and not run here/);
  // A tool with no hooks is drawn on a hosted server.
  const plain = valid('lolly_check_tool', await callCheckTool({ files: HELLO }, hosted) as Result);
  assert.equal(report(plain).renders.length, 1);
  assert.equal(plain.structuredContent.hooks, 'none');
});

test('a tool that names a network address is not drawn', async () => {
  const remote = swap(HELLO, 'template.html', text => text.replace('</svg>', '<image href="https://example.com/a.png" width="10" height="10"/></svg>'));
  const checked = await call('lolly_check_tool', { files: remote });
  assert.ok(report(checked).findings.some(f => f.code === 'render.skipped' && /network/.test(f.message)), codes(checked).join());
  assert.deepEqual(report(checked).renders, []);
  const bytes = (files: FileArg[]) => new Map(files.map(f => [f.path, new TextEncoder().encode(f.text)] as const));
  const manifest = JSON.parse(HELLO[0]!.text!);
  assert.equal(networkReach(bytes(HELLO), manifest), null);
  assert.match(networkReach(bytes(HELLO), { ...manifest, network: { allowlist: ['example.com'] } })!, /manifest/);
  assert.match(networkReach(bytes([...HELLO, { path: 'styles.css', text: '@import "//example.com/a.css";' }]), manifest)!, /styles/);
  const printed = swap(HELLO, 'template.html', text => text.replace('</svg>', '<image href="{{heading}}"/></svg>'));
  assert.equal(networkReach(bytes(printed), manifest), null, 'a printed value that is not an address is fine');
  const seeded = { ...manifest, inputs: [{ id: 'heading', type: 'text', default: 'https://example.com/a.png' }] };
  assert.match(networkReach(bytes(printed), seeded)!, /default or example/);
});

test('a hook under check has no network API on its host, and still draws', async () => {
  const files = swap(BADGE, 'hooks.js', text => text.replace('return { initials: initials,', 'return { name: [typeof host.net, typeof host.capture, typeof host.compose].join(" "), initials: initials,'));
  const checked = await call('lolly_check_tool', { files });
  assert.equal(report(checked).ok, true, JSON.stringify(report(checked).findings));
  const svg = checked.content.find(b => b.resource?.mimeType === 'image/svg+xml')!.resource!.text!;
  assert.match(svg, />undefined undefined undefined</);
});

test('the packaged file holds the files sent, under tool/, and the command line draws it as it draws the folder', async () => {
  const made = await call('lolly_make_tool', { files: BADGE, madeBy: 'A test agent' });
  assert.equal(made.structuredContent.packaged, true);
  const block = lollyBlock(made)!;
  const bytes = Uint8Array.from(Buffer.from(block.resource!.blob!, 'base64'));
  assert.equal(bytes.byteLength, made.structuredContent.bytes);
  assert.match(block.resource!.uri, /^lolly:\/\/make-tool\/[0-9a-f]{12}\/my-name-badge\.lolly$/);
  assert.match(made.structuredContent.open as string, /Trust this tool\?/);
  const inside = bundledToolFiles(readLollyFile(bytes, { allowTool: true }))!;
  assert.deepEqual([...inside.keys()].sort(), ['hooks.js', 'template.html', 'tool.json']);
  for (const file of BADGE) assert.equal(new TextDecoder().decode(inside.get(file.path)), file.text);

  const dir = mkdtempSync(join(tmpdir(), 'lolly-make-tool-'));
  try {
    const run = (args: string[]): void => { execFileSync(process.execPath, [CLI, ...args], { cwd: dir, stdio: 'pipe' }); };
    writeFileSync(join(dir, 'from-mcp.lolly'), bytes);
    run(['tool', 'pack', join(FIXTURES, 'my-name-badge'), '--output=from-cli.lolly']);
    const flags = ['--trust-tool', '--name=Grace Hopper', '--accent=#0f766e', '--export=svg', '--no-provenance'];
    // A credential carries a fresh id on every run, so the bare drawing is what is compared.
    run(['run', 'from-mcp.lolly', ...flags, '--output=mcp.svg']);
    run(['run', 'from-cli.lolly', ...flags, '--output=cli.svg']);
    const drawn = readFileSync(join(dir, 'mcp.svg'));
    assert.match(drawn.toString('utf8'), /Grace Hopper/);
    assert.ok(drawn.equals(readFileSync(join(dir, 'cli.svg'))), 'the two files draw to different bytes');
    // The same files, the same writer: the two packages hold the same entries.
    const cli = bundledToolFiles(readLollyFile(new Uint8Array(readFileSync(join(dir, 'from-cli.lolly'))), { allowTool: true }))!;
    assert.deepEqual([...cli.keys()].sort(), [...inside.keys()].sort());
    for (const [path, data] of cli) assert.ok(Buffer.from(data).equals(Buffer.from(inside.get(path)!)), path);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an asset travels as bytes, and base64 is refused for a file read as text', async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString('base64');
  const made = await call('lolly_make_tool', { files: [...HELLO, { path: 'assets/mark.png', base64: png }] });
  assert.equal(made.structuredContent.packaged, true);
  assert.ok((made.structuredContent.files as string[]).includes('assets/mark.png'));
  refusedWith(await call('lolly_check_tool', { files: [...HELLO, { path: 'hooks.js', base64: png }] }), 'request.invalid');
  refusedWith(await call('lolly_check_tool', { files: [...HELLO, { path: 'assets/a.png', base64: 'not base64!' }] }), 'request.invalid');
  refusedWith(await call('lolly_check_tool', { files: [...HELLO, { path: 'assets/a.png', base64: png, text: 'x' }] }), 'request.invalid');
});

test('hostile file names are refused before anything is read', async () => {
  const names = [
    '../tool.json', '/etc/passwd', 'assets/../../x', './tool.json', 'a//b', 'a\\b', 'C:\\x', '.env', 'assets/.git/config',
    '__proto__', 'assets/__proto__', 'constructor', 'node_modules/x.js', 'a b.html', 'caf\u00e9.html', 'x\u0000.html', 'a/b/c/d.svg',
    'x'.repeat(200), '',
  ];
  for (const path of names) {
    for (const name of ['lolly_check_tool', 'lolly_make_tool'] as const) {
      refusedWith(await call(name, { files: [...HELLO, { path, text: 'x' }] }), 'file.name');
    }
  }
  refusedWith(await call('lolly_make_tool', { files: [...HELLO, { path: 'Tool.JSON', text: '{}' }] }), 'file.name');
});

test('arguments outside the contract are refused, prototype keys included', async () => {
  refusedWith(await call('lolly_check_tool', {}), 'files.missing');
  refusedWith(await call('lolly_check_tool', { files: [] }), 'files.missing');
  refusedWith(await call('lolly_check_tool', { files: 'tool.json' }), 'files.missing');
  refusedWith(await call('lolly_check_tool', { files: HELLO, path: '/Users/someone/tool' }), 'request.invalid');
  refusedWith(await call('lolly_make_tool', { files: HELLO, output: '/tmp/x.lolly' }), 'request.invalid');
  refusedWith(await call('lolly_make_tool', { files: HELLO, madeBy: 'A\u202eB' }), 'request.invalid');
  refusedWith(await call('lolly_check_tool', { files: [...HELLO, { path: 'styles.css', text: 'a{}', mode: 0o777 }] }), 'request.invalid');
  refusedWith(await call('lolly_check_tool', { files: [...HELLO, null] }), 'request.invalid');
  const poisoned = JSON.parse('{"files":[{"path":"tool.json","text":"{}","__proto__":{"polluted":true}}]}');
  refusedWith(await call('lolly_check_tool', poisoned), 'request.invalid');
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  // A manifest that carries prototype keys is data: findings, and nothing leaks into Object.
  const proto = swap(HELLO, 'tool.json', text => text.replace('"inputs"', '"__proto__": { "polluted": true }, "constructor": { "prototype": { "polluted": true } }, "inputs"'));
  const checked = await call('lolly_check_tool', { files: proto });
  assert.equal(report(checked).ok, false);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('the limits on count, one file and the total hold', async () => {
  const many = Array.from({ length: MAKE_TOOL_LIMITS.maxFiles }, (_, i) => ({ path: `assets/f${i}.txt`, text: 'x' }));
  refusedWith(await call('lolly_check_tool', { files: [...HELLO, ...many] }), 'files.too-many');
  refusedWith(await call('lolly_make_tool', { files: [...HELLO, { path: 'styles.css', text: 'a'.repeat(MAKE_TOOL_LIMITS.maxFileBytes + 1) }] }), 'file.too-large');
  refusedWith(await call('lolly_make_tool', { files: [...HELLO, { path: 'assets/a.bin', base64: Buffer.alloc(MAKE_TOOL_LIMITS.maxFileBytes + 3).toString('base64') }] }), 'file.too-large');
  const chunk = 'a'.repeat(MAKE_TOOL_LIMITS.maxFileBytes);
  const heavy = Array.from({ length: 5 }, (_, i) => ({ path: `assets/h${i}.txt`, text: chunk }));
  refusedWith(await call('lolly_check_tool', { files: [...HELLO, ...heavy] }), 'files.too-large');
  // Lowered, to show each number is the one applied.
  const tight = { ...MAKE_TOOL_LIMITS, maxFiles: 2, maxRenders: 1 };
  refusedWith(valid('lolly_check_tool', await callCheckTool({ files: BADGE }, {}, tight) as Result), 'files.too-many');
  const capped = valid('lolly_check_tool', await callCheckTool({ files: BADGE }, {}, { ...MAKE_TOOL_LIMITS, maxRenders: 1 }) as Result);
  assert.equal(report(capped).renders.length, 1);
  assert.ok(codes(capped).includes('render.skipped'));
  const small = valid('lolly_check_tool', await callCheckTool({ files: HELLO }, {}, { ...MAKE_TOOL_LIMITS, maxPreviewBytes: 10 }) as Result);
  assert.equal((small.structuredContent.previews as Array<{ omitted?: string }>)[0]?.omitted, 'The drawing is too large to return here.');
  assert.equal(small.content.length, 2);
});

test('an example that breaks a hook fails the check, and previews can be left out', async () => {
  const files = swap(BADGE, 'hooks.js', text => text.replace('var name =', 'if (values.role === "Guest") throw new Error("no guests");\n  var name ='));
  const checked = await call('lolly_check_tool', { files, previews: false });
  assert.equal(report(checked).ok, false);
  const failed = report(checked).findings.find(f => f.code === 'render.failed');
  assert.ok(failed, codes(checked).join());
  assert.match(failed.message, /example 2/);
  assert.equal(checked.content.length, 2, 'no drawing travels with previews: false');
  assert.deepEqual(checked.structuredContent.previews, []);
});
