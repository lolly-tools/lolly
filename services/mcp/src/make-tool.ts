// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly_scaffold_tool`, `lolly_check_tool` and `lolly_make_tool`: an agent writes a
 * tool, this server checks it and hands back one `.lolly`.
 *
 * The check is `checkToolStatic` and the file is `writeToolLollyFile`
 * (@lolly-tools/node-shell), the functions `lolly tool check` and `lolly tool pack` run,
 * so a finding has the same code here as on the command line and the file is the one
 * the command writes.
 *
 * THE FILES arrive in the call as `files: [{ path, text }]`. No argument is a path on
 * this machine, and nothing is written to disk. A file under `assets/` (and
 * `thumb.png`) may arrive as `base64`.
 *
 * WHAT RUNS HERE. The tool's text is read and never executed in this process. The
 * template is drawn with the tool loaded as `sideloaded-consented`, which no in-realm
 * code path serves. Hooks run only in the strict worker thread a shared tool always
 * gets, and only on a server that is not hosted: a hosted server reports
 * `render.skipped` for a tool with hooks and draws nothing. `LOLLY_MCP_TOOL_HOOKS=off`
 * stops a local server running them too. A tool that gives a network address for a
 * picture, a script or a stylesheet is not drawn on any server, and the host a drawing
 * gets has no `net`, `capture` or `compose` and resolves no asset by address.
 *
 * ERRORS carry a stable code (`MAKE_TOOL_CODES`); a call never throws.
 */

import { createHash } from 'node:crypto';
import { ToolLoadError, createRuntime, loadTool, type HookExecutor, type Hooks } from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { bundledToolFiles, readLollyFile, writeToolLollyFile } from '@lolly-tools/node-shell/lolly-file';
import { assertRenderOk } from '@lolly-tools/node-shell/render-integrity';
import {
  PERSONAL_TOOL_PREFIX, TOOL_FINDING_CODES, checkToolStatic, isToolFilePath, looseToolFetch, looseToolFromFiles, toolCheckReport,
  type ToolCheckRenderV1, type ToolCheckReportV1, type ToolFindingV1,
} from '@lolly-tools/node-shell/tool-check';
import { isFileTransform } from '@lolly-tools/node-shell/transform-tool';
import { loadIndex } from './catalog.ts';
import { withHost } from './host.ts';
import type { ContentBlock } from './protocol.ts';
import { isHostedServer } from './rebrand.ts';
import {
  BOOL, INT, STR, ToolCodeError, base64Bytes, errorOut, failure, obj, plural, resourceUri, structuredLimitsFor, success,
  type Env, type Schema, type StructuredCtx, type StructuredResult,
} from './structured.ts';
import { TOOL_SCAFFOLD_KINDS, scaffoldFiles, scaffoldSlug, type ToolScaffoldKind } from './tool-scaffolds.ts';

/** The numbers one call works to. A test lowers them to reach a cap with a small tool. */
export interface MakeToolLimitsV1 {
  maxFiles: number;
  /** One file, as text or as the bytes its base64 carries. */
  maxFileBytes: number;
  maxTotalBytes: number;
  maxPathLength: number;
  /** Folders deep: `assets/icons/a.svg` is 3. */
  maxDepth: number;
  /** Drawings one check makes: the defaults, then examples in manifest order. */
  maxRenders: number;
  /** One drawing returned in the result; a larger one is counted and left out. */
  maxPreviewBytes: number;
  maxPreviewTotalBytes: number;
  /** Milliseconds one drawing may take before the check stops waiting. */
  renderBudgetMs: number;
}

export const MAKE_TOOL_LIMITS: Readonly<MakeToolLimitsV1> = Object.freeze({
  maxFiles: 24,
  maxFileBytes: 256 * 1024,
  maxTotalBytes: 1024 * 1024,
  maxPathLength: 96,
  maxDepth: 3,
  maxRenders: 6,
  maxPreviewBytes: 96 * 1024,
  maxPreviewTotalBytes: 384 * 1024,
  renderBudgetMs: 15_000,
});

const CODES = {
  'request.invalid': true,
  'files.missing': true,
  'files.too-many': true,
  'file.name': true,
  'file.too-large': true,
  'files.too-large': true,
  'output.too-large': true,
  internal: true,
} as const;
export type MakeToolCodeV1 = keyof typeof CODES;
export const MAKE_TOOL_CODES = Object.keys(CODES) as MakeToolCodeV1[];

const LOLLY_MIME = 'application/vnd.lolly+zip';
const OPEN_LINE = 'Open the file in Lolly: drop it on the app or choose Open. Lolly asks "Trust this tool?" before any of its code runs.';

// ─── the tool definitions ────────────────────────────────────────────────────

const FILES_ARG = {
  type: 'array',
  minItems: 1,
  maxItems: MAKE_TOOL_LIMITS.maxFiles,
  description:
    `The tool's files: tool.json and template.html, with optional styles.css, hooks.js and files under assets/. At most ${MAKE_TOOL_LIMITS.maxFiles} files, ${MAKE_TOOL_LIMITS.maxFileBytes / 1024} KiB each and ${MAKE_TOOL_LIMITS.maxTotalBytes / 1024 / 1024} MiB together.`,
  items: {
    type: 'object',
    properties: {
      path: { type: 'string', maxLength: MAKE_TOOL_LIMITS.maxPathLength, description: 'The path inside the tool folder, such as tool.json or assets/mark.svg. Letters, digits, ".", "_" and "-" only.' },
      text: { type: 'string', description: 'The file as text.' },
      base64: { type: 'string', description: 'The file bytes, base64-encoded. For a file under assets/ or thumb.png only.' },
    },
    required: ['path'],
    additionalProperties: false,
  },
} as const;

const FINDING: Schema = obj({
  code: { enum: [...TOOL_FINDING_CODES] },
  severity: { enum: ['error', 'warning'] },
  file: STR,
  line: INT,
  message: STR,
  fix: STR,
}, ['file', 'line']);

const REPORT: Schema = obj({
  version: { const: 1 },
  source: obj({ kind: { enum: ['folder', 'lolly', 'request'] }, path: STR }),
  tool: { anyOf: [{ type: 'null' }, obj({ id: STR, name: STR, version: STR }, ['name', 'version'])] },
  ok: BOOL,
  counts: obj({ errors: INT, warnings: INT }),
  findings: { type: 'array', items: FINDING },
  renders: { type: 'array', items: obj({ name: STR, label: STR, format: STR, ok: BOOL, bytes: INT, file: STR }, ['label', 'bytes', 'file']) },
});

const PREVIEW: Schema = obj({ name: STR, label: STR, format: STR, bytes: INT, uri: STR, omitted: STR }, ['label', 'uri', 'omitted']);

/** Whether hooks ran, so a clean report is never read as more than it checked. */
const HOOKS_RAN = { enum: ['none', 'strict-thread', 'not-run'] } as const;

const CHECK_OUT: Schema = obj({ report: REPORT, previews: { type: 'array', items: PREVIEW }, hooks: HOOKS_RAN, next: { type: 'array', items: STR } });

export const CHECK_TOOL_OUTPUT_SCHEMA: Schema = { type: 'object', oneOf: [CHECK_OUT, errorOut(MAKE_TOOL_CODES)] };

export const MAKE_TOOL_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  oneOf: [
    obj({
      packaged: { const: true },
      file: STR,
      bytes: INT,
      sha256: { type: 'string', pattern: '^[0-9a-f]{64}$' },
      tool: obj({ id: STR, name: STR, version: STR }, ['name', 'version']),
      files: { type: 'array', items: STR },
      report: REPORT,
      hooks: HOOKS_RAN,
      open: STR,
    }),
    obj({ packaged: { const: false }, report: REPORT, hooks: HOOKS_RAN, next: { type: 'array', items: STR } }),
    errorOut(MAKE_TOOL_CODES),
  ],
};

export const SCAFFOLD_TOOL_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  oneOf: [
    obj({
      kind: { enum: [...TOOL_SCAFFOLD_KINDS] },
      id: STR,
      files: { type: 'array', items: obj({ path: STR, text: STR }) },
      next: { type: 'array', items: STR },
    }),
    errorOut(MAKE_TOOL_CODES),
  ],
};

export const SCAFFOLD_TOOL_DEF = {
  name: 'lolly_scaffold_tool',
  title: 'Start a Lolly tool',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  description:
    'Get the starting files of a new Lolly tool: tool.json, template.html and, for a kind that calculates, hooks.js. ' +
    `The id starts "${PERSONAL_TOOL_PREFIX}", the prefix Lolly keeps for a person's own tools, and the files already pass lolly_check_tool. ` +
    'Change the inputs and the template to suit the request, then check the result with lolly_check_tool.',
  inputSchema: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: [...TOOL_SCAFFOLD_KINDS], description: 'The kind of piece: badge (a name badge, with a hook), card (a wide share card), label (a small product label), chart (bars from rows, with a hook) or poster (a tall poster).' },
      name: { type: 'string', maxLength: 60, description: 'The name the person will see, such as "Team badge". The id is made from it.' },
    },
    required: ['kind', 'name'],
    additionalProperties: false,
  },
  outputSchema: SCAFFOLD_TOOL_OUTPUT_SCHEMA,
};

export const CHECK_TOOL_DEF = {
  name: 'lolly_check_tool',
  title: 'Check a Lolly tool',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  description:
    'Check a tool you wrote, given as its files. Returns the report lolly tool check --json writes: findings with a stable code, the file, the line where one is known and one sentence saying what to change. ' +
    'When the text has no error the tool is drawn at its defaults and at each example, and each drawing comes back as SVG text to look at. ' +
    'Branch on code, fix each finding and call again until report.ok is true. ' +
    'A hosted server does not run hooks.js: it reports render.skipped for a tool that has one, and hooks says not-run. A passing check is not a review of how the piece looks.',
  inputSchema: {
    type: 'object',
    properties: {
      files: FILES_ARG,
      previews: { type: 'boolean', description: 'Return each drawing as SVG text. Default true.' },
    },
    required: ['files'],
    additionalProperties: false,
  },
  outputSchema: CHECK_TOOL_OUTPUT_SCHEMA,
};

export const MAKE_TOOL_DEF = {
  name: 'lolly_make_tool',
  title: 'Package a Lolly tool',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  description:
    'Package a tool you wrote as one .lolly file a person opens in Lolly. Runs the same check as lolly_check_tool first: with any error it returns the report and no file. ' +
    'With none it returns the .lolly as a resource, the file lolly tool pack writes, read back before it is returned. ' +
    'Tell the person what the tool makes, which fields they can change and that you wrote its hooks if it has any. Lolly asks them "Trust this tool?" before any of its code runs.',
  inputSchema: {
    type: 'object',
    properties: {
      files: FILES_ARG,
      madeBy: { type: 'string', maxLength: 80, description: 'Who the file says made the tool. Shown at the trust prompt as a statement by the sender.' },
    },
    required: ['files'],
    additionalProperties: false,
  },
  outputSchema: MAKE_TOOL_OUTPUT_SCHEMA,
};

// ─── reading the files ───────────────────────────────────────────────────────

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const REFUSED_PARTS = new Set(['__proto__', 'constructor', 'prototype', 'node_modules']);
const BINARY_OK = /^(assets\/.+|thumb\.png)$/;

function known(args: Record<string, unknown>, tool: string, allowed: readonly string[]): void {
  const extra = Object.keys(args).find(key => !allowed.includes(key));
  if (extra) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', `${tool} does not take ${extra}.`);
}

/** The request's files as bytes, every limit and name rule applied before anything is decoded. */
export function readToolFiles(value: unknown, limits: Readonly<MakeToolLimitsV1>): Map<string, Uint8Array> {
  if (!Array.isArray(value) || value.length === 0) throw new ToolCodeError<MakeToolCodeV1>('files.missing', 'files is a list of {path, text}: at least tool.json and template.html.');
  if (value.length > limits.maxFiles) throw new ToolCodeError<MakeToolCodeV1>('files.too-many', `files holds ${value.length} files and one call takes up to ${limits.maxFiles}.`);
  const files = new Map<string, Uint8Array>();
  const seen = new Set<string>();
  let total = 0;
  value.forEach((entry, i) => {
    if (!record(entry) || typeof entry.path !== 'string') throw new ToolCodeError<MakeToolCodeV1>('request.invalid', `files[${i}] needs a path and its text.`);
    const extra = Object.keys(entry).find(key => key !== 'path' && key !== 'text' && key !== 'base64');
    if (extra) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', `files[${i}] does not take ${extra}.`);
    const path = entry.path;
    const shown = JSON.stringify(path.length > 120 ? `${path.slice(0, 120)}…` : path);
    const parts = path.split('/');
    if (
      path.length > limits.maxPathLength || !isToolFilePath(path) || parts.length > limits.maxDepth
      || parts.some(part => part.startsWith('.') || REFUSED_PARTS.has(part))
    ) {
      throw new ToolCodeError<MakeToolCodeV1>('file.name', `files[${i}].path ${shown} is not a path a tool file can have: use letters, digits, ".", "_" and "-", no part starting with ".", at most ${limits.maxDepth} parts and ${limits.maxPathLength} characters.`);
    }
    const folded = path.toLowerCase();
    if (seen.has(folded)) throw new ToolCodeError<MakeToolCodeV1>('file.name', `files names ${shown} twice.`);
    seen.add(folded);
    const hasText = typeof entry.text === 'string';
    const hasBytes = typeof entry.base64 === 'string';
    if (hasText === hasBytes) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', `files[${i}] (${shown}) needs text or base64, one of the two.`);
    let bytes: Uint8Array;
    if (hasBytes) {
      if (!BINARY_OK.test(path)) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', `files[${i}] (${shown}) is read as text: send text. base64 is for a file under assets/ and for thumb.png.`);
      const compact = (entry.base64 as string).replace(/\s/g, '');
      if (base64Bytes(compact) > limits.maxFileBytes) throw new ToolCodeError<MakeToolCodeV1>('file.too-large', `files[${i}] (${shown}) is about ${base64Bytes(compact)} bytes and one file may be ${limits.maxFileBytes}.`);
      if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact)) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', `files[${i}] (${shown}): base64 is not base64.`);
      bytes = Uint8Array.from(Buffer.from(compact, 'base64'));
    } else {
      const text = entry.text as string;
      // Three bytes a character is the most UTF-8 spends on one UTF-16 unit, so this refuses before encoding.
      if (text.length > limits.maxFileBytes) throw new ToolCodeError<MakeToolCodeV1>('file.too-large', `files[${i}] (${shown}) is ${text.length} characters and one file may be ${limits.maxFileBytes} bytes.`);
      bytes = new TextEncoder().encode(text);
    }
    if (bytes.byteLength > limits.maxFileBytes) throw new ToolCodeError<MakeToolCodeV1>('file.too-large', `files[${i}] (${shown}) is ${bytes.byteLength} bytes and one file may be ${limits.maxFileBytes}.`);
    total += bytes.byteLength;
    if (total > limits.maxTotalBytes) throw new ToolCodeError<MakeToolCodeV1>('files.too-large', `The files come to more than ${limits.maxTotalBytes} bytes, which is the most one call takes.`);
    files.set(path, bytes);
  });
  return files;
}

// ─── drawing ─────────────────────────────────────────────────────────────────

interface ManifestShape {
  id: string;
  capabilities?: unknown;
  network?: unknown;
  hooks?: Record<string, unknown> | null;
  render?: { formats?: unknown; export?: unknown };
  inputs?: Array<{ id?: unknown; type?: unknown; required?: unknown; default?: unknown }>;
  examples?: Array<{ label?: unknown; values?: unknown }>;
}

const LIVE_CAPTURE_CAPS = ['capture', 'camera', 'microphone', 'screen'];
const REMOTE_VALUE = /^\s*(?:https?:)?\/\//i;
/** An element that loads the file at its address, with that address written out or printed from a value. */
const LOADING_ATTR = /<(?:img|image|use|feimage|link|script|iframe|object|embed|video|audio|source|track)\b[^>]*?\b(?:src|href|xlink:href|data|poster)\s*=\s*["']?\s*((?:https?:)?\/\/|\{\{)/gi;
const CSS_REMOTE = /url\(\s*["']?\s*(?:https?:)?\/\/|@import\b/i;

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, out);
  else if (record(value)) for (const item of Object.values(value)) strings(item, out);
  return out;
}

/**
 * Why this tool would reach the network when drawn, or null. A tool under check is
 * drawn with no network, so one that loads from an address is reported and not drawn.
 */
export function networkReach(files: ReadonlyMap<string, Uint8Array>, manifest: ManifestShape): string | null {
  if (manifest.network !== undefined || (Array.isArray(manifest.capabilities) && manifest.capabilities.includes('network'))) return 'the manifest asks for the network';
  const decode = (path: string): string => new TextDecoder().decode(files.get(path) ?? new Uint8Array());
  const drawn = [...files.keys()].filter(path => /^template\.[a-z0-9]+$/i.test(path) || /\.(css|svg|html?)$/i.test(path)).map(decode).join('\n');
  let printed = false;
  for (const match of drawn.matchAll(LOADING_ATTR)) {
    if (match[1] !== '{{') return 'the template loads a file from a network address';
    printed = true;
  }
  if (CSS_REMOTE.test(drawn)) return 'the styles load a file from a network address';
  const values = strings([(manifest.inputs ?? []).map(input => input?.default), (manifest.examples ?? []).map(example => example?.values)]);
  const remote = values.some(value => REMOTE_VALUE.test(value));
  if (remote && printed) return 'a default or example value is a network address the template loads';
  const assetIds = new Set((manifest.inputs ?? []).filter(input => input?.type === 'asset' && typeof input.id === 'string').map(input => input.id as string));
  const assetValues = strings([
    (manifest.inputs ?? []).filter(input => input?.type === 'asset').map(input => input.default),
    (manifest.examples ?? []).map(example => (record(example?.values) ? Object.entries(example.values).filter(([key]) => assetIds.has(key)).map(([, v]) => v) : [])),
  ]);
  if (assetValues.some(value => REMOTE_VALUE.test(value))) return 'an asset input starts on a network address';
  return null;
}

/** Values for required inputs the tool ships empty, from the first example that fills each. */
function requiredSeed(manifest: ManifestShape): Record<string, unknown> {
  const seed: Record<string, unknown> = {};
  for (const input of manifest.inputs ?? []) {
    if (typeof input?.id !== 'string' || input.required !== true) continue;
    if (typeof input.default === 'string' ? input.default.trim() : input.default != null) continue;
    const value = (manifest.examples ?? []).map(example => (record(example?.values) ? example.values[input.id as string] : undefined)).find(v => typeof v === 'string' && v.trim());
    if (typeof value === 'string') seed[input.id] = value;
  }
  return seed;
}

/** Whether this server runs a checked tool's hooks: never when hosted, and never when switched off. */
export function runsToolHooks(env: Env = process.env): boolean {
  return !isHostedServer(env) && !/^(0|off|false|no)$/i.test(env.LOLLY_MCP_TOOL_HOOKS ?? '');
}

/** For a tool with no hooks: nothing to compile, and a tool that turns out to carry some is refused. */
const noHooks: HookExecutor = async (tool) => {
  if (tool.hooksSource || tool.manifest.hooks) throw new Error('This server does not run a tool\'s hooks.');
  return { onInit: null, onInput: null, onFrame: null, onLevel: null, beforeExport: null, afterExport: null, exportFile: null, exportStill: null } satisfies Hooks;
};

const CUT_APIS = ['net', 'capture', 'compose'] as const;

/**
 * The host a tool under check is given: no `net`, no page capture, no nested render by
 * link, and an asset lookup that refuses an address. What is left reads the catalog.
 */
export function offlineHost(host: HostV1): HostV1 {
  // Plain objects, not proxies: the worker executor posts parts of the host to its thread.
  const assets: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(host.assets as unknown as Record<string, unknown>)) {
    assets[key] = typeof value !== 'function' ? value : (...args: unknown[]) => {
      if (strings(args).some(arg => REMOTE_VALUE.test(arg))) return Promise.reject(new Error('A tool under check is drawn with no network.'));
      return (value as (...a: unknown[]) => unknown).apply(host.assets, args);
    };
  }
  const cut: Record<string, unknown> = { ...host, assets };
  for (const api of CUT_APIS) delete cut[api];
  return cut as unknown as HostV1;
}

export interface ToolPreviewV1 { name: string; label?: string; format: string; bytes: number; text: string }

export type HooksRanV1 = 'none' | 'strict-thread' | 'not-run';

interface Drawn { renders: ToolCheckRenderV1[]; findings: ToolFindingV1[]; previews: ToolPreviewV1[]; hooks: HooksRanV1 }

function timed<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error(`${what} took longer than ${ms / 1000} seconds`)), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

async function draw(files: ReadonlyMap<string, Uint8Array>, id: string, env: Env, limits: Readonly<MakeToolLimitsV1>): Promise<Drawn> {
  const out: Drawn = { renders: [], findings: [], previews: [], hooks: 'none' };
  const manifest = JSON.parse(new TextDecoder().decode(files.get('tool.json')!)) as ManifestShape;
  const hasHooks = files.has('hooks.js') || (!!manifest.hooks && typeof manifest.hooks === 'object');
  const skip = (why: string, fix: string): Drawn => {
    out.findings.push({ code: 'render.skipped', severity: 'warning', file: 'tool.json', message: `The tool was not drawn: ${why}.`, fix });
    return out;
  };
  const caps = Array.isArray(manifest.capabilities) ? manifest.capabilities.filter((c): c is string => typeof c === 'string' && LIVE_CAPTURE_CAPS.includes(c)) : [];
  if (caps.length) return skip(`it needs ${caps.join(' and ')}`, 'Open the packed file in Lolly to try the tool; this check cannot.');
  if (isFileTransform(manifest as Parameters<typeof isFileTransform>[0])) return skip('its output comes from a file the person supplies', 'Open the packed file in Lolly to try the tool; this check cannot.');
  const reach = networkReach(files, manifest);
  if (reach) return skip(`${reach}, and a tool under check is drawn with no network`, 'Carry the file under assets/ in the tool, or try the packed file in Lolly.');
  if (hasHooks && !runsToolHooks(env)) {
    out.hooks = 'not-run';
    return skip('this server does not run a tool\'s hooks', 'Draw it where the Lolly command line is installed, with lolly tool check, or open the packed file in Lolly.');
  }

  let tool: Awaited<ReturnType<typeof loadTool>>;
  try {
    tool = await loadTool(id, looseToolFetch(id, files), { trustClass: 'sideloaded-consented' });
  } catch (error) {
    const message = ((error as Error).message ?? String(error)).split('\n')[0]!;
    out.findings.push(error instanceof ToolLoadError
      ? { code: 'tool.load', severity: 'error', file: 'tool.json', message: `The tool does not load: ${message}`, fix: 'Correct what the message names, then check again.' }
      : { code: 'render.failed', severity: 'error', file: 'template.html', message: `The tool could not be read for drawing: ${message}`, fix: 'Correct the file the message names, then check again.' });
    return out;
  }
  let hookExecutor: HookExecutor = noHooks;
  if (hasHooks) {
    const { createNodeHookExecutor } = await import('@lolly-tools/node-shell/hook-worker');
    hookExecutor = createNodeHookExecutor({ strict: true });
    out.hooks = 'strict-thread';
  }

  const formats = Array.isArray(manifest.render?.formats) ? manifest.render.formats.filter((f): f is string => typeof f === 'string').map(f => f.toLowerCase()) : [];
  const format = formats.includes('svg') ? 'svg' : 'html';
  const examples = (manifest.examples ?? []).filter(record);
  const cases: Array<{ name: string; label?: string; values: Record<string, unknown>; example: boolean }> = [
    { name: 'defaults', values: requiredSeed(manifest), example: false },
    ...examples.map((example, index) => ({
      name: `example ${index + 1}`,
      ...(typeof example.label === 'string' ? { label: example.label } : {}),
      values: record(example.values) ? example.values : {},
      example: true,
    })),
  ];
  if (cases.length > limits.maxRenders) {
    out.findings.push({ code: 'render.skipped', severity: 'warning', file: 'tool.json', message: `Only the defaults and the first ${limits.maxRenders - 1} of ${examples.length} examples were drawn.`, fix: 'Check the tool with lolly tool check on the command line to draw every example.' });
  }
  let previewTotal = 0;
  for (const one of cases.slice(0, limits.maxRenders)) {
    try {
      const text = await timed(withHost({}, async (dom, host) => {
        const runtime = await createRuntime(tool, offlineHost(host), one.values as never, { hookExecutor });
        try {
          const canvas = dom.window.document.getElementById('canvas');
          if (!canvas) throw new Error('render canvas missing');
          const hydrated = runtime.getHydrated();
          canvas.innerHTML = hydrated;
          let drawn = hydrated;
          if (format === 'svg') {
            const blob = await runtime.export(canvas as unknown as Element, 'svg', { madeWith: false } as never);
            drawn = await blob.text();
          }
          assertRenderOk({ hookErrors: runtime.hookErrors, droppedAssets: runtime.droppedAssets, format, bytes: new TextEncoder().encode(drawn) });
          return drawn;
        } finally {
          runtime.destroy();
        }
      }), limits.renderBudgetMs, `The ${one.name} drawing`);
      const bytes = new TextEncoder().encode(text).byteLength;
      out.renders.push({ name: one.name, ...(one.label ? { label: one.label } : {}), format, ok: true, bytes });
      const fits = bytes <= limits.maxPreviewBytes && previewTotal + bytes <= limits.maxPreviewTotalBytes;
      if (fits) previewTotal += bytes;
      out.previews.push({ name: one.name, ...(one.label ? { label: one.label } : {}), format, bytes, text: fits ? text : '' });
    } catch (error) {
      const message = ((error as Error).message ?? String(error)).split('\n')[0]!;
      out.renders.push({ name: one.name, ...(one.label ? { label: one.label } : {}), format, ok: false });
      out.findings.push({
        code: 'render.failed', severity: 'error', file: hasHooks ? 'hooks.js' : 'template.html',
        message: `The ${one.name} render failed: ${message}`,
        fix: one.example ? `Correct the values of ${one.name} in tool.json, or the template or hook that reads them.` : 'Correct the template or hook the message names, then check again.',
      });
    }
  }
  return out;
}

export interface ToolFilesCheck { report: ToolCheckReportV1; previews: ToolPreviewV1[]; hooks: HooksRanV1; files: Map<string, Uint8Array> }

/** The whole check of one set of files: the text checks, then the drawings when the text has no error. */
export async function checkToolFiles(files: Map<string, Uint8Array>, env: Env = process.env, limits: Readonly<MakeToolLimitsV1> = MAKE_TOOL_LIMITS): Promise<ToolFilesCheck> {
  const source = looseToolFromFiles(files);
  const ids = new Set<string>();
  try { for (const tool of (await loadIndex()).tools) ids.add(tool.id); } catch { /* no catalog here: nothing to collide with */ }
  const fixed = checkToolStatic(source, { catalogHas: id => ids.has(id) });
  const hasHooks = files.has('hooks.js');
  const clean = !fixed.findings.some(finding => finding.severity === 'error');
  const drawn: Drawn = clean && fixed.loadable && fixed.tool
    ? await draw(source.files, fixed.tool.id, env, limits)
    : { renders: [], findings: [], previews: [], hooks: hasHooks ? 'not-run' : 'none' };
  return { report: toolCheckReport(source, fixed.tool, [...fixed.findings, ...drawn.findings], drawn.renders), previews: drawn.previews, hooks: drawn.hooks, files: source.files };
}

// ─── the calls ───────────────────────────────────────────────────────────────

function asError(error: unknown): ToolCodeError<MakeToolCodeV1> {
  if (error instanceof ToolCodeError) return error as ToolCodeError<MakeToolCodeV1>;
  return new ToolCodeError<MakeToolCodeV1>('internal', error instanceof Error ? error.message : String(error));
}

const sha256Hex = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

function counted(report: ToolCheckReportV1): string {
  return `${plural(report.counts.errors, 'error')}, ${plural(report.counts.warnings, 'warning')}, ${report.renders.filter(r => r.ok).length} of ${report.renders.length} drawn`;
}

function nextSteps(report: ToolCheckReportV1): string[] {
  if (!report.ok) return ['Fix each finding at its file and line, branching on code.', 'Call lolly_check_tool again until report.ok is true.'];
  return ['Look at each drawing: a passing check is not a review of how the piece looks.', 'lolly_make_tool with the same files, to get the .lolly for the person.'];
}

export function callScaffoldTool(args: Record<string, unknown>, env: Env = process.env): StructuredResult {
  const ctx: StructuredCtx = { env, limits: structuredLimitsFor(env) };
  try {
    known(args, 'lolly_scaffold_tool', ['kind', 'name']);
    const kind = args.kind;
    if (typeof kind !== 'string' || !(TOOL_SCAFFOLD_KINDS as readonly string[]).includes(kind)) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', `kind is one of ${TOOL_SCAFFOLD_KINDS.join(', ')}.`);
    if (typeof args.name !== 'string' || !args.name.trim() || args.name.length > 60) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', 'name is the tool\'s name, 1 to 60 characters.');
    const slug = scaffoldSlug(args.name);
    if (!slug) throw new ToolCodeError<MakeToolCodeV1>('request.invalid', 'name needs a letter or a digit, for the id made from it.');
    const id = `${PERSONAL_TOOL_PREFIX}${slug}`;
    const files = scaffoldFiles(kind as ToolScaffoldKind, id, args.name.trim());
    const structured = {
      kind,
      id,
      files,
      next: ['Change the inputs and the template to suit the request. Keep the id.', 'lolly_check_tool with the files, and fix what it reports.', 'lolly_make_tool with the files, to get the .lolly for the person.'],
    };
    return success<MakeToolCodeV1>(`Started ${id}: ${plural(files.length, 'file')} for a ${kind}.`, structured, [], ctx, 'output.too-large', 'ask for the files again.');
  } catch (error) {
    return failure(asError(error));
  }
}

function previewBlocks(check: ToolFilesCheck): { listed: Array<Record<string, unknown>>; blocks: ContentBlock[] } {
  const listed: Array<Record<string, unknown>> = [];
  const blocks: ContentBlock[] = [];
  check.previews.forEach((preview, index) => {
    const head = { name: preview.name, ...(preview.label ? { label: preview.label } : {}), format: preview.format, bytes: preview.bytes };
    if (!preview.text) { listed.push({ ...head, omitted: 'The drawing is too large to return here.' }); return; }
    const file = `${index === 0 ? 'defaults' : `example-${index}`}.${preview.format}`;
    const uri = resourceUri('check-tool', sha256Hex(new TextEncoder().encode(preview.text)), file);
    listed.push({ ...head, uri });
    blocks.push({ type: 'resource', resource: { uri, mimeType: preview.format === 'svg' ? 'image/svg+xml' : 'text/html', text: preview.text } });
  });
  return { listed, blocks };
}

export async function callCheckTool(args: Record<string, unknown>, env: Env = process.env, limits: Readonly<MakeToolLimitsV1> = MAKE_TOOL_LIMITS): Promise<StructuredResult> {
  const ctx: StructuredCtx = { env, limits: structuredLimitsFor(env) };
  try {
    known(args, 'lolly_check_tool', ['files', 'previews']);
    if (args.previews !== undefined && typeof args.previews !== 'boolean') throw new ToolCodeError<MakeToolCodeV1>('request.invalid', 'previews is true or false.');
    const check = await checkToolFiles(readToolFiles(args.files, limits), env, limits);
    const { listed, blocks } = args.previews === false ? { listed: [], blocks: [] } : previewBlocks(check);
    const structured = { report: check.report, previews: listed, hooks: check.hooks, next: nextSteps(check.report) };
    const name = check.report.tool?.id ?? 'The tool';
    return success<MakeToolCodeV1>(`${name}: ${counted(check.report)}.`, structured as unknown as Record<string, unknown>, blocks, ctx, 'output.too-large', 'call again with previews: false.');
  } catch (error) {
    return failure(asError(error));
  }
}

export async function callMakeTool(args: Record<string, unknown>, env: Env = process.env, limits: Readonly<MakeToolLimitsV1> = MAKE_TOOL_LIMITS): Promise<StructuredResult> {
  const ctx: StructuredCtx = { env, limits: structuredLimitsFor(env) };
  try {
    known(args, 'lolly_make_tool', ['files', 'madeBy']);
    let madeBy: string | undefined;
    if (args.madeBy !== undefined) {
      // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what a name shown at the trust prompt must not carry
      if (typeof args.madeBy !== 'string' || !args.madeBy.trim() || args.madeBy.length > 80 || /[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/.test(args.madeBy)) {
        throw new ToolCodeError<MakeToolCodeV1>('request.invalid', 'madeBy is a name of 1 to 80 printable characters.');
      }
      madeBy = args.madeBy.trim();
    }
    const check = await checkToolFiles(readToolFiles(args.files, limits), env, limits);
    if (!check.report.ok || !check.report.tool) {
      const structured = { packaged: false, report: check.report, hooks: check.hooks, next: nextSteps({ ...check.report, ok: false }) };
      return success<MakeToolCodeV1>(`Not packaged: ${counted(check.report)}.`, structured as unknown as Record<string, unknown>, [], ctx, 'output.too-large', 'fix the first findings and call again.');
    }
    const bytes = writeToolLollyFile({ files: check.files, ...(madeBy ? { madeBy } : {}) });
    // Read back before it is returned, so "packaged" means the file opens.
    const back = bundledToolFiles(readLollyFile(bytes, { allowTool: true }));
    if (!back || back.size !== check.files.size) throw new Error('The packaged file did not read back as written.');
    const sha256 = sha256Hex(bytes);
    const file = `${check.report.tool.id}.lolly`;
    const structured = {
      packaged: true,
      file,
      bytes: bytes.byteLength,
      sha256,
      tool: check.report.tool,
      files: [...check.files.keys()].sort(),
      report: check.report,
      hooks: check.hooks,
      open: OPEN_LINE,
    };
    const block: ContentBlock = { type: 'resource', resource: { uri: resourceUri('make-tool', sha256, file), mimeType: LOLLY_MIME, blob: Buffer.from(bytes).toString('base64') } };
    const hooksNote = check.hooks === 'not-run' ? ' Its hooks were read and not run here.' : '';
    return success<MakeToolCodeV1>(`Packaged ${check.report.tool.id} as ${file}: ${plural(check.files.size, 'file')}, ${bytes.byteLength} bytes; read back clean.${hooksNote} ${OPEN_LINE}`, structured as unknown as Record<string, unknown>, [block], ctx, 'output.too-large', 'pack the folder with lolly tool pack on the command line.');
  } catch (error) {
    return failure(asError(error));
  }
}
