// SPDX-License-Identifier: MPL-2.0
// `lolly tool check`: every finding code is raised by a tool that has the fault, and by
// nothing in the two tools the agents' guide teaches from.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  TOOL_FINDING_CODES, checkToolStatic, jsonPointerLines, readToolFolder,
  type LooseTool, type ToolCheckReportV1, type ToolFindingV1,
} from '../packages/node-shell/src/tool-check.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const BIN = join(HERE, '..', 'shells', 'cli', 'bin', 'lolly.ts');
const FIXTURES = join(HERE, 'fixtures', 'tool-authoring');
const scratch = mkdtempSync(join(tmpdir(), 'lolly-tool-check-'));
after(() => rmSync(scratch, { recursive: true, force: true }));

const seen = new Set<string>();
const TEMPLATE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><text>{{label}}</text></svg>';
const base = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: 'my-probe', name: 'Probe', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
  render: { width: 10, height: 10, formats: ['svg'] },
  inputs: [{ id: 'label', type: 'text', label: 'Label', default: 'x' }],
  ...extra,
});

function loose(files: Record<string, string>): LooseTool {
  return { kind: 'folder', path: '/nowhere', files: new Map(Object.entries(files).map(([k, v]) => [k, new TextEncoder().encode(v)])), findings: [] };
}
function statics(files: Record<string, string>, catalogHas?: (id: string) => boolean): ToolFindingV1[] {
  const { findings } = checkToolStatic(loose(files), catalogHas ? { catalogHas } : {});
  for (const f of findings) seen.add(f.code);
  return findings;
}
const tool = (manifest: Record<string, unknown>, more: Record<string, string> = {}): Record<string, string> =>
  ({ 'tool.json': JSON.stringify(manifest, null, 2), 'template.html': TEMPLATE, ...more });
const codes = (findings: ToolFindingV1[]): string[] => findings.map(f => f.code);
const one = (findings: ToolFindingV1[], code: string): ToolFindingV1 => {
  const hit = findings.find(f => f.code === code);
  assert.ok(hit, `expected ${code}, got ${codes(findings).join(', ') || 'nothing'}`);
  assert.ok(hit.message && hit.fix, 'a finding says what is wrong and what to change');
  return hit;
};

function cli(args: string[]): { status: number; stdout: string; stderr: string } {
  const r = spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
  return { status: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
}
function checkJson(path: string, extra: string[] = []): { status: number; report: ToolCheckReportV1; ok: boolean } {
  const r = cli(['tool', 'check', path, '--json', ...extra]);
  const envelope = JSON.parse(r.stdout) as { ok: boolean; command: string; result: ToolCheckReportV1 };
  assert.equal(envelope.command, 'tool');
  for (const f of envelope.result.findings) seen.add(f.code);
  return { status: r.status, report: envelope.result, ok: envelope.ok };
}
function folder(name: string, files: Record<string, string>): string {
  const dir = join(scratch, name);
  mkdirSync(dir, { recursive: true });
  for (const [rel, content] of Object.entries(files)) writeFileSync(join(dir, rel), content);
  return dir;
}

test('a clean tool has no findings', () => {
  assert.deepEqual(statics(tool(base())), []);
});

test('files.missing: no manifest, no template', () => {
  assert.equal(one(statics({ 'template.html': TEMPLATE }), 'files.missing').file, 'tool.json');
  assert.equal(one(statics({ 'tool.json': JSON.stringify(base()) }), 'files.missing').file, 'template.html');
});

test('files.name and files.size come from reading the folder', () => {
  const named = folder('named', tool(base()));
  writeFileSync(join(named, 'bad name.txt'), 'x');
  const read = readToolFolder(named);
  assert.equal(one(read.findings, 'files.name').file, 'bad name.txt');
  assert.ok(!read.files.has('bad name.txt'));
  const many = folder('many', tool(base()));
  for (let i = 0; i < 520; i++) writeFileSync(join(many, `f${i}.txt`), '');
  one(readToolFolder(many).findings, 'files.size');
  for (const f of [...read.findings, ...readToolFolder(many).findings]) seen.add(f.code);
});

test('a folder read leaves out dotfiles and node_modules', () => {
  const dir = folder('hidden', tool(base()));
  writeFileSync(join(dir, '.DS_Store'), 'x');
  mkdirSync(join(dir, 'node_modules'));
  writeFileSync(join(dir, 'node_modules', 'x.js'), 'x');
  assert.deepEqual([...readToolFolder(dir).files.keys()].sort(), ['template.html', 'tool.json']);
});

test('manifest.json: a manifest that does not parse', () => {
  const finding = one(statics({ 'tool.json': '{\n  "id": "my-probe",\n  oops\n}', 'template.html': TEMPLATE }), 'manifest.json');
  assert.equal(finding.severity, 'error');
});

test('manifest.schema names the line of the value to change', () => {
  const manifest = base();
  (manifest.inputs as Array<Record<string, unknown>>)[0]!.type = 'words';
  const finding = one(statics(tool(manifest)), 'manifest.schema');
  const source = JSON.stringify(manifest, null, 2).split('\n');
  assert.match(source[finding.line! - 1]!, /"type": "words"/);
  assert.match(finding.message, /\/inputs\/0\/type/);
});

test('jsonPointerLines records keys, items and nested values', () => {
  const lines = jsonPointerLines('{\n  "a": [\n    1,\n    { "b": "x" }\n  ],\n  "c/d": true\n}');
  assert.equal(lines.get('/a'), 2);
  assert.equal(lines.get('/a/0'), 3);
  assert.equal(lines.get('/a/1/b'), 4);
  assert.equal(lines.get('/c~1d'), 6);
});

test('id.catalog and id.namespace', () => {
  assert.equal(one(statics(tool(base({ id: 'qr-code' })), id => id === 'qr-code'), 'id.catalog').severity, 'error');
  assert.equal(one(statics(tool(base({ id: 'probe' }))), 'id.namespace').severity, 'warning');
  assert.ok(!codes(statics(tool(base()))).includes('id.namespace'));
});

test('input.unused, and what counts as a use', () => {
  const extra = { id: 'tagline', type: 'text', label: 'Tagline', default: '' };
  const manifest = base({ inputs: [{ id: 'label', type: 'text', label: 'Label', default: 'x' }, extra] });
  const finding = one(statics(tool(manifest)), 'input.unused');
  assert.match(JSON.stringify(manifest, null, 2).split('\n')[finding.line! - 1]!, /\{/);
  // Read by a hook, by another input's showIf, or printed inside a block: all uses.
  assert.ok(!codes(statics(tool(base({ ...manifest, hooks: { onInit: true } }), { 'hooks.js': 'function onInit({ model }) { return { n: model.find(function (i) { return i.id === "tagline"; }) }; }' }))).includes('input.unused'));
  const gated = base({ inputs: [{ id: 'label', type: 'text', label: 'Label', default: 'x', showIf: { tagline: 'on' } }, extra] });
  assert.ok(!codes(statics(tool(gated))).includes('input.unused'));
  assert.ok(!codes(statics({ ...tool(manifest), 'template.html': '<svg>{{label}}{{#if tagline}}<g/>{{/if}}</svg>' })).includes('input.unused'));
});

test('input.reserved: an input named like a link parameter', () => {
  const manifest = base({ inputs: [{ id: 'format', type: 'text', label: 'Format', default: 'x' }] });
  one(statics({ ...tool(manifest), 'template.html': '<svg>{{format}}</svg>' }), 'input.reserved');
});

test('template.undeclared: a misspelt name in a tool with no hooks', () => {
  const finding = one(statics({ ...tool(base()), 'template.html': '<svg>\n  <text>{{label}}</text>\n  <text>{{lable}}</text>\n</svg>' }), 'template.undeclared');
  assert.equal(finding.line, 3);
  // Hooks may add names of their own, so the same template with hooks is not judged.
  assert.ok(!codes(statics(tool(base({ hooks: { onInit: true } }), { 'template.html': '<svg>{{label}}{{extra}}</svg>', 'hooks.js': 'function onInit() { return { extra: 1 }; }' }))).includes('template.undeclared'));
});

test('hooks.missing, hooks.undeclared and hooks.module', () => {
  assert.equal(one(statics(tool(base({ hooks: { onInit: true } }))), 'hooks.missing').file, 'hooks.js');
  one(statics(tool(base(), { 'hooks.js': 'function onInit() {}' })), 'hooks.undeclared');
  one(statics(tool(base({ hooks: { onInit: true, module: true } }), { 'hooks.js': 'function onInit() {}' })), 'hooks.module');
});

test('hooks.realm and hooks.ambient give the line', () => {
  const hooks = '// document is fine in a comment\nfunction onInit() {\n  var el = document.createElement("canvas");\n  return fetch("https://example.com");\n}';
  const findings = statics(tool(base({ hooks: { onInit: true } }), { 'hooks.js': hooks }));
  assert.equal(one(findings, 'hooks.realm').line, 3);
  assert.equal(one(findings, 'hooks.ambient').line, 4);
  // host.net.fetch is the supported path and is not flagged.
  assert.ok(!codes(statics(tool(base({ hooks: { onInit: true }, requires: ['net'] }), { 'hooks.js': 'function onInit({ host }) { return host.net.fetch("https://example.com"); }' }))).includes('hooks.ambient'));
});

test('hooks.effect.clock and hooks.effect.random warn with line numbers', () => {
  const hooks = 'function onInit() {\n  const ts = Date.now();\n  return { ts, r: Math.random() };\n}';
  const findings = statics(tool(base({ hooks: { onInit: true } }), { 'hooks.js': hooks }));
  const clock = one(findings, 'hooks.effect.clock');
  const rand = one(findings, 'hooks.effect.random');
  assert.equal(clock.severity, 'warning');
  assert.equal(clock.line, 2);
  assert.equal(rand.severity, 'warning');
  assert.equal(rand.line, 3);
});

test('hooks.model: reading an input straight off the model', () => {
  const finding = one(statics(tool(base({ hooks: { onInit: true } }), { 'hooks.js': 'function onInit({ model }) {\n  return { shout: String(model.label).toUpperCase() };\n}' })), 'hooks.model');
  assert.equal(finding.line, 2);
  assert.match(finding.fix, /Object\.fromEntries/);
});

test('requires.missing and requires.unused', () => {
  const hooks = 'function onInit({ host }) { return host.text.toPath("a", {}); }';
  assert.match(one(statics(tool(base({ hooks: { onInit: true } }), { 'hooks.js': hooks })), 'requires.missing').message, /host\.text/);
  assert.deepEqual(codes(statics(tool(base({ hooks: { onInit: true }, requires: ['text'] }), { 'hooks.js': hooks }))), []);
  one(statics(tool(base({ hooks: { onInit: true }, requires: ['pdf'] }), { 'hooks.js': 'function onInit() { return {}; }' })), 'requires.unused');
});

test('the two tools the guide teaches from check clean, renders included', () => {
  for (const name of ['my-hello-card', 'my-name-badge']) {
    const { status, report, ok } = checkJson(join(FIXTURES, name));
    assert.equal(status, 0, name);
    assert.equal(ok, true);
    assert.deepEqual(report.findings, [], name);
    assert.equal(report.tool?.id, name);
    assert.ok(report.renders.length >= 1 && report.renders.every(r => r.ok && r.format === 'svg' && (r.bytes ?? 0) > 0));
  }
  assert.equal(checkJson(join(FIXTURES, 'my-name-badge')).report.renders.length, 3, 'defaults and both examples');
});

test('render.failed: a hook that throws at export fails the check with exit 1', () => {
  const dir = folder('throws', tool(base({ hooks: { beforeExport: true } }), { 'hooks.js': 'function beforeExport() { throw new Error("no good"); }' }));
  const { status, report, ok } = checkJson(dir);
  assert.equal(status, 1);
  assert.equal(ok, false);
  assert.equal(report.ok, false);
  const finding = one(report.findings, 'render.failed');
  assert.match(finding.message, /defaults/);
  assert.equal(report.renders[0]!.ok, false);
});

test('tool.load: an engine range this engine is outside of', () => {
  const dir = folder('future', tool(base({ engineVersion: '^99.0.0' })));
  const { status, report } = checkJson(dir);
  assert.equal(status, 1);
  one(report.findings, 'tool.load');
});

test('render.skipped: a tool that needs a camera is not rendered, and that is a warning', () => {
  const dir = folder('camera', tool(base({ capabilities: ['camera'] })));
  const { status, report } = checkJson(dir);
  assert.equal(status, 0);
  assert.equal(one(report.findings, 'render.skipped').severity, 'warning');
  assert.deepEqual(report.renders, []);
});

test('warnings alone leave the exit code at 0; --out-dir keeps the renders', () => {
  const dir = folder('warned', tool(base({ id: 'probe' })));
  const out = join(scratch, 'kept');
  const { status, report } = checkJson(dir, [`--out-dir=${out}`]);
  assert.equal(status, 0);
  assert.equal(report.counts.warnings, 1);
  assert.equal(report.renders[0]!.file, join(out, 'defaults.svg'));
});

test('the human report prints the code, the place and the fix', () => {
  const dir = folder('human', tool(base({ id: 'probe' })));
  const r = cli(['tool', 'check', dir]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /! tool\.json:2 {2}id\.namespace/);
  assert.match(r.stdout, /Fix: Rename the id to "my-probe"/);
  assert.match(r.stdout, /probe 1\.0\.0: 0 errors, 1 warning, 1 of 1 renders/);
});

test('usage: a missing path, an unknown verb and an unknown flag are exit 2', () => {
  assert.equal(cli(['tool', 'check']).status, 2);
  assert.equal(cli(['tool', 'lint', FIXTURES]).status, 2);
  assert.equal(cli(['tool', 'check', join(FIXTURES, 'my-hello-card'), '--fast']).status, 2);
  assert.equal(cli(['tool', 'check', join(scratch, 'absent')]).status, 2);
});

test('every finding code is exercised above', () => {
  // A copied fixture keeps this test honest about the catalog collision through the CLI too.
  const copy = join(scratch, 'collide');
  cpSync(join(FIXTURES, 'my-hello-card'), copy, { recursive: true });
  writeFileSync(join(copy, 'tool.json'), JSON.stringify(base({ id: 'qr-code' })));
  one(checkJson(copy).report.findings, 'id.catalog');
  assert.deepEqual(TOOL_FINDING_CODES.filter(code => !seen.has(code)), []);
});
