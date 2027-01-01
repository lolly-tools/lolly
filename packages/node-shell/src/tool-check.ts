// SPDX-License-Identifier: MPL-2.0
/**
 * One loose tool, read and checked without a catalog: the reader and the static half of
 * `lolly tool check`, and the reader `lolly tool pack` writes from.
 *
 * A loose tool is a folder (`tool.json`, `template.html`, optional `styles.css`,
 * `hooks.js`, `assets/`) or a `.lolly` that carries one. Both read into the same map of
 * folder-relative path to bytes, so every check and the packer see one shape.
 *
 * The findings are for a program to act on: each carries a stable `code`, the file, the
 * line where one is known, and one sentence saying what to change. Codes are a contract.
 * A code may be added; an existing code never changes meaning.
 */
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RESERVED, validateManifest } from '@lolly/engine';
import { bundledToolFiles, readLollyFile } from './lolly-file.ts';
import { analyseEffects, analyseRequires, stripComments } from './tool-source-checks.ts';

/** Ids for a person's own tools start here, and a catalog tool may not. */
export const PERSONAL_TOOL_PREFIX = 'my-';

export const TOOL_FOLDER_MAX_FILES = 512;
export const TOOL_FOLDER_MAX_BYTES = 64 * 1024 * 1024;

/** Every code `lolly tool check` can report. Additive only. */
export const TOOL_FINDING_CODES = [
  'files.missing', 'files.name', 'files.size',
  'manifest.json', 'manifest.schema',
  'id.catalog', 'id.namespace',
  'input.unused', 'input.reserved', 'template.undeclared',
  'hooks.missing', 'hooks.undeclared', 'hooks.module', 'hooks.realm', 'hooks.ambient', 'hooks.model',
  'hooks.effect.clock', 'hooks.effect.random',
  'requires.missing', 'requires.unused',
  'tool.load', 'render.failed', 'render.skipped',
] as const;
export type ToolFindingCode = (typeof TOOL_FINDING_CODES)[number];

export interface ToolFindingV1 {
  code: ToolFindingCode;
  severity: 'error' | 'warning';
  /** Folder-relative path of the file to change. */
  file?: string;
  /** 1-based line in `file`, where one is known. */
  line?: number;
  message: string;
  /** One sentence: what to change. */
  fix: string;
}

/** One render `lolly tool check` attempted. */
export interface ToolCheckRenderV1 {
  /** `defaults`, or `example 1`, `example 2` in manifest order. */
  name: string;
  label?: string;
  format: string;
  ok: boolean;
  bytes?: number;
  /** Where the bytes were kept, with `--out-dir`. */
  file?: string;
}

/** The `result` of `lolly tool check --json`. */
export interface ToolCheckReportV1 {
  version: 1;
  source: { kind: LooseToolKind; path: string };
  tool: { id: string; name?: string; version?: string } | null;
  ok: boolean;
  counts: { errors: number; warnings: number };
  findings: ToolFindingV1[];
  renders: ToolCheckRenderV1[];
}

/** Where a loose tool was read from. `request` is a set of files held in memory, with no path. */
export type LooseToolKind = 'folder' | 'lolly' | 'request';

export interface LooseTool {
  kind: LooseToolKind;
  path: string;
  files: Map<string, Uint8Array>;
  /** Findings met while reading (a refused file name, a folder past its limits). */
  findings: ToolFindingV1[];
}

const text = (bytes: Uint8Array | undefined): string | null => (bytes ? new TextDecoder().decode(bytes) : null);

/** Read a tool folder: every file under it, dotfiles and `node_modules` left out, links never followed. */
export function readToolFolder(dir: string): LooseTool {
  const files = new Map<string, Uint8Array>();
  const findings: ToolFindingV1[] = [];
  let total = 0;
  const walk = (abs: string, rel: string): void => {
    for (const name of readdirSync(abs).sort()) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const path = join(abs, name);
      const at = rel ? `${rel}/${name}` : name;
      const stat = lstatSync(path);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) { walk(path, at); continue; }
      if (!stat.isFile()) continue;
      if (!/^[\w./-]+$/.test(at)) {
        findings.push({ code: 'files.name', severity: 'error', file: at, message: `"${at}" has a character a tool file cannot carry.`, fix: 'Rename the file using letters, digits, ".", "_" and "-" only.' });
        continue;
      }
      total += stat.size;
      if (files.size >= TOOL_FOLDER_MAX_FILES || total > TOOL_FOLDER_MAX_BYTES) {
        if (!findings.some(f => f.code === 'files.size')) findings.push({ code: 'files.size', severity: 'error', message: `The folder holds more than ${TOOL_FOLDER_MAX_FILES} files or ${TOOL_FOLDER_MAX_BYTES / 1024 / 1024} MiB.`, fix: 'Remove files the tool does not use, such as build output or source artwork.' });
        return;
      }
      files.set(at, new Uint8Array(readFileSync(path)));
    }
  };
  walk(dir, '');
  return { kind: 'folder', path: dir, files, findings };
}

/** True for a folder-relative path a tool file may carry: plain characters, no empty, `.` or `..` part. */
export function isToolFilePath(path: string): boolean {
  return /^[\w./-]+$/.test(path) && !path.startsWith('/') && path.split('/').every(part => part !== '' && part !== '.' && part !== '..');
}

/**
 * A loose tool from files already in memory, such as the ones a request carried. The
 * same name rule and limits a folder is read under, so the checks see one shape.
 */
export function looseToolFromFiles(entries: Iterable<readonly [string, Uint8Array]>): LooseTool {
  const files = new Map<string, Uint8Array>();
  const findings: ToolFindingV1[] = [];
  let total = 0;
  for (const [path, bytes] of entries) {
    if (!isToolFilePath(path)) {
      findings.push({ code: 'files.name', severity: 'error', file: path, message: `"${path}" has a character a tool file cannot carry.`, fix: 'Rename the file using letters, digits, ".", "_" and "-" only.' });
      continue;
    }
    total += bytes.byteLength;
    if (files.size >= TOOL_FOLDER_MAX_FILES || total > TOOL_FOLDER_MAX_BYTES) {
      if (!findings.some(f => f.code === 'files.size')) findings.push({ code: 'files.size', severity: 'error', message: `The tool holds more than ${TOOL_FOLDER_MAX_FILES} files or ${TOOL_FOLDER_MAX_BYTES / 1024 / 1024} MiB.`, fix: 'Remove files the tool does not use, such as build output or source artwork.' });
      break;
    }
    files.set(path, bytes);
  }
  return { kind: 'request', path: '', files, findings };
}

/** The `fetchFile` a loose tool's files answer through: `<id>/<rel>` to that file's text. */
export function looseToolFetch(id: string, files: ReadonlyMap<string, Uint8Array>): (path: string) => Promise<string> {
  return async path => {
    const bytes = files.get(path.slice(id.length + 1));
    if (!bytes) throw new Error(`Missing tool file: ${path}`);
    return new TextDecoder().decode(bytes);
  };
}

/** Read a loose tool from a folder or a `.lolly` that carries one. Throws a plain message for anything else. */
export function readLooseTool(path: string): LooseTool {
  const stat = lstatSync(path);
  if (stat.isDirectory()) return readToolFolder(path);
  const contents = readLollyFile(new Uint8Array(readFileSync(path)), { allowTool: true });
  const files = bundledToolFiles(contents);
  if (!files) throw new Error('This .lolly file carries no tool. lolly tool check reads a tool folder or a .lolly that holds a tool.');
  return { kind: 'lolly', path, files, findings: [] };
}

/**
 * The 1-based line each JSON pointer starts on, for a document that parses. Keys are
 * recorded at the key, array items at the item, so a schema error points at the place
 * to edit.
 */
export function jsonPointerLines(source: string): Map<string, number> {
  const lines = new Map<string, number>();
  let pos = 0;
  let line = 1;
  const skip = (): void => {
    for (; pos < source.length; pos++) {
      const c = source[pos];
      if (c === '\n') line++;
      else if (c !== ' ' && c !== '\t' && c !== '\r') break;
    }
  };
  const string = (): string => {
    const start = pos++;
    for (; pos < source.length && source[pos] !== '"'; pos++) if (source[pos] === '\\') pos++;
    pos++;
    try { return JSON.parse(source.slice(start, pos)) as string; } catch { return ''; }
  };
  const value = (pointer: string): void => {
    skip();
    lines.set(pointer, line);
    const c = source[pos];
    if (c === '{') {
      pos++;
      for (skip(); pos < source.length && source[pos] !== '}'; skip()) {
        if (source[pos] === ',') { pos++; continue; }
        const keyLine = line;
        const key = string();
        skip();
        pos++; // the colon
        const child = `${pointer}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`;
        value(child);
        lines.set(child, keyLine);
      }
      pos++;
    } else if (c === '[') {
      pos++;
      let index = 0;
      for (skip(); pos < source.length && source[pos] !== ']'; skip()) {
        if (source[pos] === ',') { pos++; continue; }
        value(`${pointer}/${index++}`);
      }
      pos++;
    } else if (c === '"') {
      string();
    } else {
      for (; pos < source.length && !/[,\]}\s]/.test(source[pos]!); pos++);
    }
  };
  try { value(''); } catch { /* a document that does not parse has no lines to give */ }
  return lines;
}

/** The nearest recorded line for a pointer: itself, else its closest parent. */
function lineOf(lines: Map<string, number>, pointer: string): number | undefined {
  for (let at = pointer === '/' ? '' : pointer; ; at = at.slice(0, at.lastIndexOf('/'))) {
    const hit = lines.get(at);
    if (hit !== undefined) return hit;
    if (!at) return undefined;
  }
}

const lineAt = (source: string, index: number): number => source.slice(0, index).split('\n').length;
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Remedies for ambient reaches reported by analyseEffects, keeping tool-check single-sourced. */
const AMBIENT_FIX: Record<string, string> = {
  fetch: 'host.net.fetch, with the host declared in the manifest',
  XMLHttpRequest: 'host.net.fetch, with the host declared in the manifest',
  WebSocket: 'host.net, or remove the connection',
  EventSource: 'host.net, or remove the connection',
  indexedDB: 'host.state',
  eval: 'plain code',
  'new Function': 'plain code',
  'import()': 'code written in hooks.js itself',
  'require()': 'code written in hooks.js itself',
};
const NODE_AMBIENT_RE = /(?<![\w$.])process\./;

/** Inputs that pair with the reserved size parameters on purpose, as the catalog validator allows. */
const DIMENSIONAL_IDS = new Set(['width', 'height', 'w', 'h', 'unit', 'dpi']);

/** Identifiers a template may print though no input declares them. */
const TEMPLATE_BUILTINS = new Set(['this', 'else', 'true', 'false', 'null', 'undefined']);

export interface StaticCheckOptions {
  /** True when a mounted catalog already lists this id under another folder. */
  catalogHas?: (id: string) => boolean;
}

interface ManifestShape {
  id?: unknown;
  name?: unknown;
  version?: unknown;
  hooks?: Record<string, unknown> | null;
  requires?: unknown;
  render?: { formats?: unknown; when?: { input?: unknown } };
  renditionOf?: { input?: unknown };
  inputs?: Array<{ id?: unknown; type?: unknown; showIf?: unknown; fields?: Array<{ id?: unknown }> }>;
}

/** Every key any `showIf` in the manifest reads. */
function showIfKeys(inputs: NonNullable<ManifestShape['inputs']>): Set<string> {
  const keys = new Set<string>();
  const read = (rule: unknown): void => {
    if (Array.isArray(rule)) rule.forEach(read);
    else if (rule && typeof rule === 'object') for (const key of Object.keys(rule)) keys.add(key);
  };
  for (const input of inputs) read(input.showIf);
  return keys;
}

/**
 * The checks that read text only. Returns the findings and the parsed manifest's
 * identity, or null when `tool.json` is missing or does not parse.
 */
export function checkToolStatic(tool: LooseTool, opts: StaticCheckOptions = {}): { findings: ToolFindingV1[]; tool: ToolCheckReportV1['tool']; loadable: boolean } {
  const findings: ToolFindingV1[] = [...tool.findings];
  const add = (finding: ToolFindingV1): void => { findings.push(finding); };
  const manifestText = text(tool.files.get('tool.json'));
  const template = text(tool.files.get('template.html'));
  if (manifestText === null) add({ code: 'files.missing', severity: 'error', file: 'tool.json', message: 'The tool has no tool.json.', fix: 'Add tool.json with id, name, version, engineVersion, status, render and inputs.' });
  if (template === null) add({ code: 'files.missing', severity: 'error', file: 'template.html', message: 'The tool has no template.html.', fix: 'Add template.html, the markup the tool draws.' });
  if (manifestText === null) return { findings, tool: null, loadable: false };

  let manifest: ManifestShape;
  try {
    manifest = JSON.parse(manifestText) as ManifestShape;
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('tool.json must hold one object');
  } catch (error) {
    const at = /position (\d+)/.exec((error as Error).message);
    add({ code: 'manifest.json', severity: 'error', file: 'tool.json', ...(at ? { line: lineAt(manifestText, Number(at[1])) } : {}), message: `tool.json is not JSON: ${(error as Error).message}`, fix: 'Correct the JSON syntax at the place named.' });
    return { findings, tool: null, loadable: false };
  }
  const lines = jsonPointerLines(manifestText);
  const identity = typeof manifest.id === 'string'
    ? { id: manifest.id, ...(typeof manifest.name === 'string' ? { name: manifest.name } : {}), ...(typeof manifest.version === 'string' ? { version: manifest.version } : {}) }
    : null;

  const schema = validateManifest(manifest);
  for (const issue of schema.errors) {
    const line = lineOf(lines, issue.path);
    add({ code: 'manifest.schema', severity: 'error', file: 'tool.json', ...(line ? { line } : {}), message: `${issue.path} ${issue.message}`, fix: `Correct ${issue.path === '/' ? 'the top level of tool.json' : issue.path} in tool.json: the value ${issue.message}.` });
  }

  if (identity) {
    const idLine = lineOf(lines, '/id');
    if (opts.catalogHas?.(identity.id)) add({ code: 'id.catalog', severity: 'error', file: 'tool.json', ...(idLine ? { line: idLine } : {}), message: `The id "${identity.id}" belongs to a tool in the catalog.`, fix: `Give the tool its own id, starting "${PERSONAL_TOOL_PREFIX}".` });
    else if (!identity.id.startsWith(PERSONAL_TOOL_PREFIX)) add({ code: 'id.namespace', severity: 'warning', file: 'tool.json', ...(idLine ? { line: idLine } : {}), message: `The id "${identity.id}" does not start "${PERSONAL_TOOL_PREFIX}", so a later catalog tool could take the same id.`, fix: `Rename the id to "${PERSONAL_TOOL_PREFIX}${identity.id}" unless the tool is going into a catalog.` });
  }

  const inputs = Array.isArray(manifest.inputs) ? manifest.inputs.filter(input => input && typeof input.id === 'string') : [];
  const hooksDeclared = !!manifest.hooks && typeof manifest.hooks === 'object';
  const hooksText = text(tool.files.get('hooks.js'));
  const hooksCode = hooksText === null ? '' : stripComments(hooksText);
  // Everything a template can read an input from: the markup, the styles and the sibling data templates.
  const drawn = [...tool.files.entries()]
    .filter(([path]) => /^(template\.[a-z0-9]+|styles\.css)$/i.test(path))
    .map(([, bytes]) => text(bytes) ?? '')
    .join('\n');
  const gates = showIfKeys(inputs);
  for (const key of [manifest.render?.when?.input, manifest.renditionOf?.input]) if (typeof key === 'string') gates.add(key);

  inputs.forEach((input, index) => {
    const id = input.id as string;
    const line = lineOf(lines, `/inputs/${index}`);
    if (RESERVED.has(id) && !DIMENSIONAL_IDS.has(id)) add({ code: 'input.reserved', severity: 'warning', file: 'tool.json', ...(line ? { line } : {}), message: `The input id "${id}" is a reserved link parameter, so a link or a command line flag cannot set this input.`, fix: `Rename the input, for example "${id}Value".` });
    const word = new RegExp(`(?<![\\w$-])${escapeRe(id)}(?![\\w$-])`);
    const inTemplate = [...drawn.matchAll(/\{\{[\s\S]*?\}\}/g)].some(m => word.test(m[0]));
    if (inTemplate || word.test(hooksCode) || gates.has(id)) return;
    add({ code: 'input.unused', severity: 'warning', file: 'tool.json', ...(line ? { line } : {}), message: `Nothing reads the input "${id}": the template does not print it and the hooks do not name it.`, fix: `Print it in template.html as {{${id}}}, or remove the input.` });
  });

  // With no hooks every value the template prints is a declared input, so a name that is
  // not one is a spelling mistake that would draw nothing. Hooks may add names of their own.
  if (template !== null && !hooksDeclared && hooksText === null) {
    const declared = new Set(inputs.map(input => input.id as string));
    const flat = template
      .replace(/\{\{!--[\s\S]*?--\}\}|\{\{![\s\S]*?\}\}/g, m => m.replace(/[^\n]/g, ' '))
      .replace(/\{\{#(each|with)\b[\s\S]*?\{\{\/\1\}\}/g, m => m.replace(/[^\n]/g, ' '));
    const seen = new Set<string>();
    for (const m of flat.matchAll(/\{\{\{?\s*([A-Za-z_][\w]*)\s*\}?\}\}/g)) {
      const name = m[1]!;
      if (declared.has(name) || TEMPLATE_BUILTINS.has(name) || seen.has(name)) continue;
      seen.add(name);
      add({ code: 'template.undeclared', severity: 'warning', file: 'template.html', line: lineAt(flat, m.index), message: `The template prints {{${name}}}, which no input declares, so it draws nothing.`, fix: `Declare an input with the id "${name}" in tool.json, or correct the name.` });
    }
  }

  const hooksLine = lineOf(lines, '/hooks');
  if (hooksDeclared && manifest.hooks!.module === true) add({ code: 'hooks.module', severity: 'error', file: 'tool.json', ...(hooksLine ? { line: hooksLine } : {}), message: 'The manifest declares module hooks, which a shared tool cannot carry.', fix: 'Remove "module" from hooks and write hooks.js as a classic script.' });
  if (hooksDeclared && hooksText === null) add({ code: 'hooks.missing', severity: 'error', file: 'hooks.js', message: 'The manifest declares hooks and the tool has no hooks.js.', fix: 'Add hooks.js, or remove "hooks" from tool.json.' });
  if (!hooksDeclared && hooksText !== null) add({ code: 'hooks.undeclared', severity: 'warning', file: 'tool.json', message: 'The tool has a hooks.js that the manifest does not declare, so it never runs.', fix: 'Add "hooks" to tool.json naming the hooks the file defines, or delete hooks.js.' });

  if (hooksText !== null) {
    const effects = analyseEffects(hooksText);
    for (const hit of effects.realmBound) {
      add({ code: 'hooks.realm', severity: 'error', file: 'hooks.js', line: hit.line, message: `hooks.js uses "${hit.name}", which does not exist where a shared tool's hooks run.`, fix: `Remove the use of ${hit.name} and work from the values and the host bridge the hook is given.` });
    }
    for (const hit of effects.effects) {
      if (hit.category === 'clock') {
        add({ code: 'hooks.effect.clock', severity: 'warning', file: 'hooks.js', line: hit.line, message: `hooks.js reads wall-clock time via "${hit.name}", so output can drift between runs.`, fix: `Pass a date or timestamp input when repeatable output matters, or keep "${hit.name}" only for live previews.` });
      } else if (hit.category === 'random') {
        add({ code: 'hooks.effect.random', severity: 'warning', file: 'hooks.js', line: hit.line, message: `hooks.js calls "${hit.name}", so output can vary between runs.`, fix: 'Take an explicit seed input and run a seeded PRNG instead of ambient randomness.' });
      } else if (hit.name in AMBIENT_FIX) {
        add({ code: 'hooks.ambient', severity: 'error', file: 'hooks.js', line: hit.line, message: `hooks.js reaches "${hit.name}", which a shared tool's hooks are refused.`, fix: `Use ${AMBIENT_FIX[hit.name]!}.` });
      }
    }
    const code = hooksText
      .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
      .replace(/(^|[^:\\])\/\/[^\n]*/g, (_m, pre: string) => pre)
      .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, m => m.replace(/[^\n]/g, ' '));
    const procHit = NODE_AMBIENT_RE.exec(code);
    if (procHit) {
      add({ code: 'hooks.ambient', severity: 'error', file: 'hooks.js', line: lineAt(code, procHit.index), message: 'hooks.js reaches "process", which a shared tool\'s hooks are refused.', fix: "Use the tool's inputs." });
    }
    // The model a hook receives is a list of inputs, so `model.<input id>` reads nothing.
    for (const input of inputs) {
      const id = input.id as string;
      if (id in Array.prototype) continue;
      const m = new RegExp(`(?<![\\w$.])model\\.${escapeRe(id)}(?![\\w$])`).exec(code);
      if (m) { add({ code: 'hooks.model', severity: 'warning', file: 'hooks.js', line: lineAt(code, m.index), message: `hooks.js reads model.${id}, and the model is a list of inputs, so the value is always undefined.`, fix: `Build the values first: const values = Object.fromEntries(model.map(i => [i.id, i.value])); then read values.${id}.` }); break; }
    }
    const required = analyseRequires(hooksText).required as string[];
    const declared = Array.isArray(manifest.requires) ? (manifest.requires as unknown[]).filter((v): v is string => typeof v === 'string') : [];
    const requiresLine = lineOf(lines, '/requires') ?? lineOf(lines, '/engineVersion');
    for (const api of required) if (!declared.includes(api)) add({ code: 'requires.missing', severity: 'error', file: 'tool.json', ...(requiresLine ? { line: requiresLine } : {}), message: `hooks.js calls host.${api} without checking that it exists, and "requires" does not list it.`, fix: `Add "${api}" to "requires" in tool.json, or guard the call with if (host.${api}).` });
    for (const api of declared) if (!required.includes(api)) add({ code: 'requires.unused', severity: 'warning', file: 'tool.json', ...(requiresLine ? { line: requiresLine } : {}), message: `"requires" lists "${api}", which hooks.js does not call unguarded, so the tool is refused on hosts where it would run.`, fix: `Remove "${api}" from "requires".` });
  }

  const loadable = template !== null && schema.valid && !findings.some(f => f.severity === 'error' && (f.code === 'hooks.missing' || f.code === 'files.missing'));
  return { findings, tool: identity, loadable };
}

/** Errors first, then by file and line, so the first finding is the first thing to fix. */
export function sortFindings(findings: readonly ToolFindingV1[]): ToolFindingV1[] {
  return [...findings].sort((a, b) =>
    (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1)
    || (a.file ?? '').localeCompare(b.file ?? '')
    || (a.line ?? 0) - (b.line ?? 0)
    || a.code.localeCompare(b.code));
}

export function toolCheckReport(source: LooseTool, tool: ToolCheckReportV1['tool'], findings: readonly ToolFindingV1[], renders: ToolCheckRenderV1[]): ToolCheckReportV1 {
  const sorted = sortFindings(findings);
  const errors = sorted.filter(f => f.severity === 'error').length;
  return { version: 1, source: { kind: source.kind, path: source.path }, tool, ok: errors === 0, counts: { errors, warnings: sorted.length - errors }, findings: sorted, renders };
}
