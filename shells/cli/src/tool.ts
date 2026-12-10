// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly tool`: check and pack one tool that is in no catalog.
 *
 *   lolly tool check <folder|file.lolly> [--out-dir=<dir>] [--json]
 *   lolly tool pack <folder> [--output=<file.lolly>] [--made-by=<name>] [--force] [--json]
 *
 * `check` reads the tool's text (manifest, template, hooks) and then renders it: once at
 * its defaults and once per example in the manifest, each through the render path
 * `lolly run` takes, with the hooks in the strict thread a shared tool always gets.
 * With `--json` the envelope's `result` is a `ToolCheckReportV1`. Exit 0 when no finding
 * is an error (warnings do not fail), 1 when one is, 2 for a wrong invocation.
 *
 * `pack` writes the `.lolly` the app writes when a tool is shared as a file. It runs the
 * text checks first and refuses (exit 4) while one is an error, so a file that cannot
 * open is never written. It does not render; `check` does.
 */

import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { toolDirs } from '@lolly-tools/node-shell/content-roots';
import { sriSha256, writeToolLollyFile } from '@lolly-tools/node-shell/lolly-file';
import {
  checkToolStatic, readLooseTool, sortFindings, toolCheckReport,
  type LooseTool, type ToolCheckRenderV1, type ToolFindingV1,
} from '@lolly-tools/node-shell/tool-check';
import { refuseUnknownFlags } from './args.ts';
import { emitResult } from './envelope.ts';
import { EXIT, refused, usageError } from './exit-codes.ts';
import { note, writeOut } from './output.ts';

export const TOOL_CHECK_VALUE_FLAGS = ['out-dir'] as const;
export const TOOL_PACK_VALUE_FLAGS = ['output', 'made-by'] as const;
export const TOOL_PACK_BOOL_FLAGS = ['force'] as const;

const USAGE = 'usage: lolly tool check <folder|file.lolly> [--out-dir=<dir>] [--json]\n       lolly tool pack <folder> [--output=<file.lolly>] [--made-by=<name>] [--force] [--json]';
const isOn = (v: string | undefined): boolean => v !== undefined && !/^(0|false|off|no)$/i.test(v);

/** The `fetchFile` a loose tool's files answer through: `<id>/<rel>` to that file's text. */
export function looseToolFetch(id: string, files: ReadonlyMap<string, Uint8Array>): (path: string) => Promise<string> {
  return async path => {
    const bytes = files.get(path.slice(id.length + 1));
    if (!bytes) throw new Error(`Missing tool file: ${path}`);
    return new TextDecoder().decode(bytes);
  };
}

function open(path: string | undefined, what: string): LooseTool {
  if (!path) throw usageError(USAGE, 'MISSING_ARGUMENT');
  const absolute = resolve(process.cwd(), path);
  if (!existsSync(absolute)) throw usageError(`No folder or file at ${path} (${what}).`, 'FILE_NOT_FOUND');
  try {
    return readLooseTool(absolute);
  } catch (error) {
    throw usageError((error as Error).message, 'BAD_INPUT');
  }
}

/** True when the active catalog lists this id under a folder other than the one being read. */
function catalogHas(source: LooseTool): (id: string) => boolean {
  if (source.kind !== 'folder') return () => false;
  let dirs: ReturnType<typeof toolDirs> | null = null;
  try { dirs = toolDirs(); } catch { /* no content root: nothing to collide with */ }
  return id => {
    const hit = dirs?.get(id);
    return !!hit && resolve(hit.dir) !== resolve(source.path);
  };
}

interface ExampleShape { label?: unknown; values?: Record<string, unknown> }

/** Render the tool at its defaults and at each example. Every failure is a finding, never a throw. */
async function renderAll(source: LooseTool, id: string, outDir: string, keep: boolean): Promise<{ renders: ToolCheckRenderV1[]; findings: ToolFindingV1[] }> {
  const renders: ToolCheckRenderV1[] = [];
  const findings: ToolFindingV1[] = [];
  const manifest = JSON.parse(new TextDecoder().decode(source.files.get('tool.json')!)) as Omit<import('./smoke.ts').SmokeManifest, 'examples'> & { examples?: ExampleShape[] };
  const smoke = await import('./smoke.ts');
  const skip = smoke.skipReason(manifest);
  if (skip || smoke.isTransform(manifest)) {
    findings.push({ code: 'render.skipped', severity: 'warning', file: 'tool.json', message: `The tool was not rendered: ${skip ?? 'its output comes from a file the person supplies'}.`, fix: 'Open the packed file in Lolly to try the tool; this check cannot.' });
    return { renders, findings };
  }
  const fetchFile = looseToolFetch(id, source.files);
  const format = smoke.pickSmokeFormat(manifest.render.formats);
  const seed = smoke.requiredSeed(manifest);
  const cases: Array<{ name: string; label?: string; values?: Record<string, unknown> }> = [
    { name: 'defaults' },
    ...(manifest.examples ?? []).map((example, index) => ({
      name: `example ${index + 1}`,
      ...(typeof example.label === 'string' ? { label: example.label } : {}),
      values: example.values ?? {},
    })),
  ];
  for (const [index, one] of cases.entries()) {
    const stem = index === 0 ? 'defaults' : `example-${index}`;
    let used = format ?? 'html';
    let path = join(outDir, `${stem}.${used}`);
    const capture = smoke.captureStdio();
    try {
      try {
        if (!format) throw Object.assign(new Error('no browser-free format'), { code: 'FORMAT_UNAVAILABLE' });
        const { runToolCli } = await import('./run.ts');
        await runToolCli({ toolId: id, params: { 'no-provenance': '1', ...(one.values ? {} : seed) }, ...(one.values ? { inputValues: one.values } : {}), outputPath: path, format, fetchFile, sideloaded: true, browserTier: false });
      } catch (error) {
        // A layout whose first format needs a browser is still loaded, hydrated and run
        // through its hooks as html, which is what this check is for.
        if ((error as { code?: string }).code !== 'FORMAT_UNAVAILABLE') throw error;
        used = 'html';
        path = join(outDir, `${stem}.html`);
        await smoke.renderHtmlHeadless(id, path, one.values ? {} : seed, { fetchFile, sideloaded: true, ...(one.values ? { values: one.values } : {}) });
      }
      capture.restore();
      if (!existsSync(path)) throw new Error(`no ${used} was written`);
      renders.push({ name: one.name, ...(one.label ? { label: one.label } : {}), format: used, ok: true, bytes: (await stat(path)).size, ...(keep ? { file: path } : {}) });
    } catch (error) {
      capture.restore();
      const message = ((error as Error).message ?? String(error)).split('\n')[0]!;
      const loading = (error as Error).name === 'ToolLoadError';
      renders.push({ name: one.name, ...(one.label ? { label: one.label } : {}), format: used, ok: false });
      findings.push(loading
        ? { code: 'tool.load', severity: 'error', file: 'tool.json', message: `The tool does not load: ${message}`, fix: 'Correct what the message names, then check again.' }
        : { code: 'render.failed', severity: 'error', file: manifest.hooks ? 'hooks.js' : 'template.html', message: `The ${one.name} render failed: ${message}`, fix: one.values ? `Correct the values of ${one.name} in tool.json, or the template or hook that reads them.` : 'Correct the template or hook the message names, then check again.' });
      if (loading) break;
    }
  }
  return { renders, findings };
}

function printFindings(findings: readonly ToolFindingV1[], print: (line: string) => void): void {
  for (const f of findings) {
    const at = f.file ? `${f.file}${f.line ? `:${f.line}` : ''}  ` : '';
    print(`${f.severity === 'error' ? '✗' : '!'} ${at}${f.code}\n    ${f.message}\n    Fix: ${f.fix}\n`);
  }
}

async function checkCommand(path: string | undefined, flags: Record<string, string>, json: boolean): Promise<number> {
  refuseUnknownFlags('tool check', flags, TOOL_CHECK_VALUE_FLAGS);
  if (flags['out-dir'] === '' || flags['out-dir'] === '1') throw usageError('--out-dir needs a value: write --out-dir=<dir>.', 'MISSING_FLAG_VALUE');
  const source = open(path, 'the tool to check');
  const fixed = checkToolStatic(source, { catalogHas: catalogHas(source) });
  const keep = flags['out-dir'] !== undefined;
  const outDir = keep ? resolve(process.cwd(), flags['out-dir']!) : await mkdtemp(join(tmpdir(), 'lolly-tool-check-'));
  if (keep) await mkdir(outDir, { recursive: true });
  const rendered = fixed.loadable && fixed.tool
    ? await renderAll(source, fixed.tool.id, outDir, keep)
    : { renders: [], findings: [] };
  const report = toolCheckReport(source, fixed.tool, [...fixed.findings, ...rendered.findings], rendered.renders);
  const exit = report.ok ? EXIT.OK : EXIT.FAILED;
  const print = (line: string): void => { (json ? process.stderr : process.stdout).write(line); };
  if (!json) {
    printFindings(report.findings, print);
    for (const r of report.renders) print(`${r.ok ? '✓' : '✗'} ${r.name}${r.label ? ` (${r.label})` : ''}  ${r.format}${r.bytes !== undefined ? `  ${r.bytes.toLocaleString()} B` : ''}${r.file ? `  ${r.file}` : ''}\n`);
    const name = report.tool ? `${report.tool.id}${report.tool.version ? ` ${report.tool.version}` : ''}` : basename(source.path);
    print(`${name}: ${report.counts.errors} ${report.counts.errors === 1 ? 'error' : 'errors'}, ${report.counts.warnings} ${report.counts.warnings === 1 ? 'warning' : 'warnings'}, ${report.renders.filter(r => r.ok).length} of ${report.renders.length} renders\n`);
  } else {
    await emitResult(report, exit);
  }
  return exit;
}

async function packCommand(path: string | undefined, flags: Record<string, string>, json: boolean): Promise<number> {
  refuseUnknownFlags('tool pack', flags, [...TOOL_PACK_VALUE_FLAGS, ...TOOL_PACK_BOOL_FLAGS]);
  for (const flag of TOOL_PACK_VALUE_FLAGS) if (flags[flag] === '' || flags[flag] === '1') throw usageError(`--${flag} needs a value: write --${flag}=<value>.`, 'MISSING_FLAG_VALUE');
  const source = open(path, 'the tool folder to pack');
  if (source.kind !== 'folder') throw usageError('lolly tool pack takes a tool folder. This is already a .lolly file.', 'BAD_INPUT');
  const fixed = checkToolStatic(source, { catalogHas: catalogHas(source) });
  const findings = sortFindings(fixed.findings);
  const errors = findings.filter(f => f.severity === 'error');
  if (errors.length || !fixed.tool) {
    if (!json) printFindings(errors, line => { process.stderr.write(line); });
    throw refused(`Not packed: ${errors.length} ${errors.length === 1 ? 'error' : 'errors'} in the tool${errors[0] ? ` (first: ${errors[0].code}, ${errors[0].message})` : ''}. Run lolly tool check ${path} for the list.`, 'TOOL_CHECK_FAILED');
  }
  const output = flags.output ?? `${fixed.tool.id}.lolly`;
  if (output !== '-' && !/\.lolly$/i.test(output)) throw usageError('--output names a .lolly file.', 'BAD_FLAG_VALUE');
  const bytes = writeToolLollyFile({ files: source.files, ...(flags['made-by'] ? { madeBy: flags['made-by'] } : {}) });
  if (output === '-') {
    if (json) throw usageError('--output=- writes the file to stdout, where --json writes its report. Name a file.', 'CONFLICTING_FLAGS');
    await writeOut(Buffer.from(bytes));
    return EXIT.OK;
  }
  const destination = resolve(process.cwd(), output);
  if (existsSync(destination) && !isOn(flags.force)) throw refused(`${output} exists. Pass --force to replace the file.`, 'OUTPUT_EXISTS');
  await writeFile(destination, bytes);
  // The file is read back before it is reported, so "written" means it opens.
  const back = readLooseTool(destination);
  if (back.files.size !== source.files.size) throw new Error(`${output} did not read back as written.`);
  const warnings = findings.filter(f => f.severity === 'warning');
  const result = {
    version: 1 as const,
    file: destination,
    bytes: bytes.byteLength,
    sha256: sriSha256(new Uint8Array(await readFile(destination))),
    tool: fixed.tool,
    files: [...source.files.keys()].sort(),
    warnings,
  };
  if (json) await emitResult(result, EXIT.OK);
  else {
    printFindings(warnings, line => { process.stderr.write(line); });
    note(`Packed ${fixed.tool.id}${fixed.tool.version ? ` ${fixed.tool.version}` : ''}: ${source.files.size} ${source.files.size === 1 ? 'file' : 'files'}, ${bytes.byteLength.toLocaleString()} B, ${output}`);
  }
  return EXIT.OK;
}

export async function toolCli(positionals: string[], flags: Record<string, string>, opts: { json?: boolean } = {}): Promise<number> {
  const [verb, path, ...rest] = positionals;
  if (rest.length) throw usageError(`lolly tool ${verb ?? ''} takes one path.\n${USAGE}`, 'UNEXPECTED_ARGUMENT');
  if (verb === 'check') return checkCommand(path, flags, !!opts.json);
  if (verb === 'pack') return packCommand(path, flags, !!opts.json);
  throw usageError(USAGE, verb ? 'UNKNOWN_SUBCOMMAND' : 'MISSING_ARGUMENT');
}
