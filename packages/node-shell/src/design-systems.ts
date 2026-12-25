// SPDX-License-Identifier: MPL-2.0
/**
 * The terminal shells' shared, on-device design-system store.
 *
 * Web keeps the same idea in IndexedDB; Node gets plain, inspectable files under
 * the one shared LOLLY_STATE_DIR. The CLI and TUI both call this module, so a
 * colour started in one is immediately the active token document in the other.
 * Imported source files are retained beside the normalized tokens rather than
 * discarded: a mixed bag of fonts, marks and references can arrive in any order.
 */
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { mkdir, readFile, rename, writeFile, rm } from 'node:fs/promises';
import { storeZip, readStoredTokensDoc, canonicalJson } from '@lolly/engine';
import { resolveStateDir } from './state-dir.ts';
import { settleBrandPageWrite, withoutRecordedBrandPage } from '../../../engine/src/brand-page-address.ts';
import { pathToFileURL } from 'node:url';
import type { AssetFontFace } from '../../../engine/src/font-assets.ts';
import { fontMetadata } from './font-metadata.ts';

const FORMAT = 1;
const INDEX_FILE = 'design-systems.json';

export interface NodeDesignResource {
  name: string;
  file: string;
  bytes: number;
  addedAt: string;
  font?: Awaited<ReturnType<typeof fontMetadata>>;
  checksum?: string;
}

export interface NodeDesignSystem {
  id: string;
  label: string;
  createdAt: string;
  updatedAt: string;
  source: { kind: 'colour' | 'file' | 'manual'; name?: string };
  /** Null for a resources-first workspace; renders keep using catalog defaults. */
  tokensFile: string | null;
  resources: NodeDesignResource[];
  /** The design system this one follows (system-parent.ts). */
  parent?: NodeDesignParent;
}

/** A parent on this computer: another terminal system by id, or a file such as a shared repository's tokens.json. */
export interface NodeDesignParent {
  kind: 'system' | 'file';
  /** The system's id, or the file's absolute path. */
  from: string;
  label: string;
  /** Token groups that follow; absent for all of them. */
  follow?: string[];
  /** The parent document last taken, as a file beside this system's tokens. */
  baseFile: string;
  takenAt: string;
}

interface Registry {
  format: number;
  active: string | null;
  startSeen: boolean;
  systems: NodeDesignSystem[];
}

const emptyRegistry = (): Registry => ({ format: FORMAT, active: null, startSeen: false, systems: [] });
const rootDir = (): string => join(resolveStateDir().dir, 'design-systems');
const indexPath = (): string => join(resolveStateDir().dir, INDEX_FILE);

function safeRegistry(value: unknown): Registry {
  if (!value || typeof value !== 'object') return emptyRegistry();
  const v = value as Partial<Registry>;
  return {
    format: FORMAT,
    active: typeof v.active === 'string' ? v.active : null,
    startSeen: v.startSeen === true,
    systems: Array.isArray(v.systems)
      ? v.systems.filter((s): s is NodeDesignSystem => !!s && typeof s.id === 'string' && typeof s.label === 'string')
      : [],
  };
}

async function readRegistry(): Promise<Registry> {
  try { return safeRegistry(JSON.parse(await readFile(indexPath(), 'utf8'))); }
  catch { return emptyRegistry(); }
}

async function writeRegistry(registry: Registry): Promise<void> {
  const dir = resolveStateDir().dir;
  await mkdir(dir, { recursive: true });
  const target = indexPath();
  const tmp = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(registry, null, 2) + '\n', { mode: 0o600 });
  await rename(tmp, target);
}

const slug = (value: string): string => value.toLowerCase()
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'design-system';

function nextId(label: string, registry: Registry): string {
  const base = slug(label);
  if (!registry.systems.some(s => s.id === base)) return base;
  let n = 2;
  while (registry.systems.some(s => s.id === `${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export async function listNodeDesignSystems(): Promise<{ active: string | null; systems: NodeDesignSystem[] }> {
  const registry = await readRegistry();
  return { active: registry.active, systems: registry.systems };
}

export async function activeNodeDesignSystem(): Promise<NodeDesignSystem | null> {
  const registry = await readRegistry();
  return registry.systems.find(s => s.id === registry.active) ?? null;
}

export async function readActiveDesignSystemTokens(): Promise<unknown | null> {
  const active = await activeNodeDesignSystem();
  if (!active?.tokensFile) return null;
  // Spellings only. The design brief and a brand page leave flagged text out and say where.
  try { return readStoredTokensDoc(JSON.parse(await readFile(join(resolveStateDir().dir, active.tokensFile), 'utf8'))); }
  catch { return null; }
}

/** Older retained resources are inspected too, so an existing system gains its faces. */
export async function nodeDesignSystemFonts(system: NodeDesignSystem): Promise<AssetFontFace[]> {
  const faces: AssetFontFace[] = [];
  for (const resource of system.resources) {
    if (!resource.font && !/\.(ttf|otf|woff2)$/i.test(resource.name)) continue;
    const file = join(resolveStateDir().dir, resource.file);
    if (!existsSync(file)) continue;
    try {
      const bytes = resource.font && resource.checksum ? undefined : new Uint8Array(await readFile(file));
      const meta = resource.font ?? await fontMetadata(bytes!);
      faces.push({ id: `user/font/${createHash('sha256').update(resource.file).digest('hex').slice(0, 16)}`,
        ...meta, url: pathToFileURL(file).href,
        checksum: resource.checksum ?? `sha256-${createHash('sha256').update(bytes!).digest('base64')}` });
    } catch { /* Unreadable retained material is not a font face. */ }
  }
  return faces;
}

/** A portable, web-readable brand pack for the active Node-side system.
 * Unknown source material also travels in an additive `resources/` part; Node
 * readers restore it, while older/web readers still load the token head. */
export async function exportActiveDesignSystem(): Promise<{
  bytes: Uint8Array;
  filename: string;
  system: NodeDesignSystem;
}> {
  const system = await activeNodeDesignSystem();
  if (!system) throw new Error('No active design system to export.');
  if (!system.tokensFile) throw new Error('This system only has staged resources. Add a colour or import tokens before exporting it.');
  const tokenBytes = new Uint8Array(await readFile(join(resolveStateDir().dir, system.tokensFile)));
  const tokens: unknown = JSON.parse(new TextDecoder().decode(tokenBytes));

  const encode = (value: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(value, null, 2) + '\n');
  const faces = await nodeDesignSystemFonts(system);
  const fontUrls = new Set(faces.map(face => face.url));
  const fontRows = faces.map((face, index) => ({
    id: `user/fonts/${face.family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}/${index}`,
    format: face.format,
    file: `fonts/${system.resources.find(resource => pathToFileURL(join(resolveStateDir().dir, resource.file)).href === face.url)!.name}`,
    mime: `font/${face.format}`,
    meta: { family: face.family, weight: face.weight, style: face.style, source: 'brand-pack' },
  }));
  const entries: Array<{ name: string; bytes: Uint8Array }> = [
    // The setting behind a recorded brand page address stays with this machine (plan 351 B5).
    { name: 'tokens.json', bytes: canonicalJson(tokens) === canonicalJson(withoutRecordedBrandPage(tokens)) ? tokenBytes : encode(withoutRecordedBrandPage(tokens)) },
    { name: 'fonts.json', bytes: encode(fontRows) },
    { name: 'logos.json', bytes: encode([]) },
    { name: 'prefs.json', bytes: encode({}) },
  ];
  const resourceRows: Array<NodeDesignResource & { archiveFile: string }> = [];
  for (const resource of system.resources) {
    try {
      const bytes = new Uint8Array(await readFile(join(resolveStateDir().dir, resource.file)));
      const isFont = fontUrls.has(pathToFileURL(join(resolveStateDir().dir, resource.file)).href);
      const archiveFile = `${isFont ? 'fonts' : 'resources'}/${resource.name}`;
      entries.push({ name: archiveFile, bytes });
      resourceRows.push({ ...resource, archiveFile });
    } catch { /* a missing staged file cannot make the token pack unexportable */ }
  }
  entries.push({ name: 'resources.json', bytes: encode(resourceRows) });

  const integrity = Object.fromEntries(entries.map(entry => [
    entry.name,
    `sha256-${createHash('sha256').update(entry.bytes).digest('base64')}`,
  ]));
  const manifestEntry = { name: 'manifest.json', bytes: encode({
    format: 'lolly-brand', formatVersion: 3, minReader: 1, app: 'lolly-cli',
    exportedAt: new Date().toISOString(), label: system.label,
    counts: { tokens: true, fontFamilies: new Set(faces.map(face => face.family)).size, fontFiles: faces.length, logos: 0, prefs: 0, versions: 0, frozen: 0, resources: resourceRows.length },
    integrity,
  }) };
  const readmeEntry = { name: 'lolly.txt', bytes: new TextEncoder().encode(
    `Lolly design system - ${system.label}\n\nOpen this .lolly file in Lolly. It contains the token head and ${resourceRows.length} retained resource${resourceRows.length === 1 ? '' : 's'}.\n`,
  ) };
  const safe = slug(system.label).replace(/(^|-)([a-z])/g, (_, lead: string, ch: string) => lead + ch.toUpperCase());
  return {
    // The web intake reads the first entry for an instant, allocation-light
    // preflight. ZIP entry order is otherwise semantically irrelevant.
    bytes: storeZip([manifestEntry, readmeEntry, ...entries]),
    filename: `LollyBrand-${safe || 'MyDesignSystem'}-${new Date().toISOString().slice(0, 10)}.lolly`,
    system,
  };
}

/**
 * Keep the source bytes when the import changed nothing but spellings. An import that
 * left flagged text out, or restored words, stores the document it made: the source
 * bytes would put that text back.
 */
function storedTokenBytes(tokens: unknown, bytes?: Uint8Array): string | Uint8Array {
  if (bytes) {
    const source: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (canonicalJson(source) === canonicalJson(withoutRecordedBrandPage(source)) &&
      canonicalJson(readStoredTokensDoc(source)) === canonicalJson(tokens)) return bytes;
  }
  return JSON.stringify(tokens, null, 2) + '\n';
}

export async function createNodeDesignSystem(input: {
  label: string;
  /** Null starts a resources-first workspace without overriding catalog tokens. */
  tokens: unknown | null;
  source?: NodeDesignSystem['source'];
  tokenBytes?: Uint8Array;
}): Promise<NodeDesignSystem> {
  const registry = await readRegistry();
  const id = nextId(input.label, registry);
  const now = new Date().toISOString();
  const tokensFile = input.tokens === null ? null : `design-systems/${id}/tokens.json`;
  await mkdir(join(rootDir(), id), { recursive: true });
  // A new system is an import or a copy, so a brand page address never arrives with it (plan 351 B5).
  if (tokensFile) await writeFile(join(resolveStateDir().dir, tokensFile), storedTokenBytes(withoutRecordedBrandPage(input.tokens), input.tokenBytes), { mode: 0o600 });
  const record: NodeDesignSystem = {
    id, label: input.label.trim() || 'My design system', createdAt: now, updatedAt: now,
    source: input.source ?? { kind: 'manual' }, tokensFile, resources: [],
  };
  registry.systems.push(record);
  registry.active = id;
  registry.startSeen = true;
  await writeRegistry(registry);
  return record;
}

/** Give a resources-first workspace its token head without creating a second
 * system. Import/init callers use this only when tokensFile is still null. */
export async function writeNodeDesignSystemTokens(input: {
  id: string;
  tokens: unknown;
  tokenBytes?: Uint8Array;
  source: NodeDesignSystem['source'];
  label?: string;
  /** The publisher's own --record-address. Otherwise this head's own setting stands, whatever `tokens` holds (plan 351 B5). */
  brandPage?: 'publisher';
}): Promise<NodeDesignSystem> {
  const registry = await readRegistry();
  const record = registry.systems.find(s => s.id === input.id);
  if (!record) throw new Error(`There is no design system “${input.id}”.`);
  const rel = `design-systems/${record.id}/tokens.json`;
  await mkdir(join(rootDir(), record.id), { recursive: true });
  const current: unknown = !input.brandPage && record.tokensFile ? await readFile(join(resolveStateDir().dir, record.tokensFile), 'utf8').then(JSON.parse).catch(() => null) : null;
  const tokens = settleBrandPageWrite(input.tokens, current, input.brandPage);
  await writeFile(join(resolveStateDir().dir, rel), storedTokenBytes(tokens, input.tokenBytes), { mode: 0o600 });
  record.tokensFile = rel;
  record.source = input.source;
  if (input.label) record.label = input.label;
  record.updatedAt = new Date().toISOString();
  registry.active = record.id;
  registry.startSeen = true;
  await writeRegistry(registry);
  return record;
}

/** One system's token document, or null when it has none or its file cannot be read. */
export async function readNodeDesignSystemTokens(id: string): Promise<unknown | null> {
  const record = (await readRegistry()).systems.find(s => s.id === id);
  if (!record?.tokensFile) return null;
  try { return readStoredTokensDoc(JSON.parse(await readFile(join(resolveStateDir().dir, record.tokensFile), 'utf8'))); }
  catch { return null; }
}

/** Record what `id` follows and the parent document it last took. Null stops following and deletes that document. */
export async function setNodeDesignParent(id: string, parent: Omit<NodeDesignParent, 'baseFile' | 'takenAt'> | null, base?: unknown): Promise<NodeDesignSystem> {
  const registry = await readRegistry();
  const record = registry.systems.find(s => s.id === id);
  if (!record) throw new Error(`There is no design system “${id}”.`);
  const baseFile = `design-systems/${record.id}/parent.json`;
  if (!parent) {
    delete record.parent;
    await rm(join(resolveStateDir().dir, baseFile), { force: true });
  } else {
    await mkdir(join(rootDir(), record.id), { recursive: true });
    await writeFile(join(resolveStateDir().dir, baseFile), JSON.stringify(base, null, 2) + '\n', { mode: 0o600 });
    record.parent = { ...parent, baseFile, takenAt: new Date().toISOString() };
  }
  await writeRegistry(registry);
  return record;
}

/** The parent document `record` last took, or null when it follows nothing or that file is gone. */
export async function readNodeDesignParentBase(record: NodeDesignSystem): Promise<unknown | null> {
  if (!record.parent) return null;
  try { return JSON.parse(await readFile(join(resolveStateDir().dir, record.parent.baseFile), 'utf8')); }
  catch { return null; }
}

export async function activateNodeDesignSystem(id: string): Promise<NodeDesignSystem> {
  const registry = await readRegistry();
  const record = registry.systems.find(s => s.id === id);
  if (!record) throw new Error(`There is no design system “${id}” in ${indexPath()}.`);
  registry.active = id;
  registry.startSeen = true;
  await writeRegistry(registry);
  return record;
}

/** Keep arbitrary material with the active system. It is intentionally not
 * interpreted here; importers normalize what they understand and retain the
 * rest so a font/logo/reference never blocks a colour-first start. */
export async function addNodeDesignResources(
  resources: Array<{ name: string; bytes: Uint8Array }>,
): Promise<NodeDesignSystem> {
  const registry = await readRegistry();
  const record = registry.systems.find(s => s.id === registry.active);
  if (!record) throw new Error('No active design system. Start one with `lolly system init --color=#7c3aed`.');
  const dir = join(rootDir(), record.id, 'resources');
  await mkdir(dir, { recursive: true });
  for (const resource of resources) {
    const clean = basename(resource.name).replace(/[^a-zA-Z0-9._-]+/g, '-') || 'resource';
    let name = clean;
    let n = 2;
    while (record.resources.some(r => r.name === name)) {
      const dot = clean.lastIndexOf('.');
      name = dot > 0 ? `${clean.slice(0, dot)}-${n}${clean.slice(dot)}` : `${clean}-${n}`;
      n += 1;
    }
    const rel = `design-systems/${record.id}/resources/${name}`;
    await writeFile(join(resolveStateDir().dir, rel), resource.bytes, { mode: 0o600 });
    let font: NodeDesignResource['font'];
    if (/\.(ttf|otf|woff2)$/i.test(name)) {
      try { font = await fontMetadata(resource.bytes); } catch { /* Keep unsupported files as resources. */ }
    }
    record.resources.push({ name, file: rel, bytes: resource.bytes.byteLength, addedAt: new Date().toISOString(),
      ...(font ? { font, checksum: `sha256-${createHash('sha256').update(resource.bytes).digest('base64')}` } : {}) });
  }
  record.updatedAt = new Date().toISOString();
  await writeRegistry(registry);
  return record;
}

export async function nodeStartSeen(): Promise<boolean> { return (await readRegistry()).startSeen; }

export async function markNodeStartSeen(): Promise<void> {
  const registry = await readRegistry();
  if (registry.startSeen) return;
  registry.startSeen = true;
  await writeRegistry(registry);
}
