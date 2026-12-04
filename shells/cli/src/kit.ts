// SPDX-License-Identifier: MPL-2.0
/** Kits stored with unchanged marks in a shared asset root (plan 388). */
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, open, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve, sep } from 'node:path';
import { PARTNER_KIT_ASSET_TYPE, PARTNER_KIT_MAX_BYTES, type PartnerKitV1 } from '@lolly-tools/core/partner-kit-v1';
import type { CreativeWorkRecordV1 } from '@lolly-tools/core/rights-v1';
import { readBrandPageKit, type BrandPageKitMark } from '@lolly-tools/node-shell/brand-page-read';
import { readFolderKit } from './folder-kit.ts';
import { checkPartnerKit } from '@lolly/engine';
import { refuseUnknownFlags } from './args.ts';
import { emitResult } from './envelope.ts';
import { usageError } from './exit-codes.ts';
import { writeOut } from './output.ts';

interface KitAsset {
  id: string;
  name: string;
  type: string;
  version: string;
  tier: string;
  formats: Array<{ format: string; url: string; checksum: string; size: number }>;
  meta?: Record<string, unknown>;
  rights?: { works: CreativeWorkRecordV1[] };
}
interface KitIndex { assets: KitAsset[]; [key: string]: unknown }

const jsonBytes = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
const hash = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const sri = (bytes: Uint8Array): string => `sha256-${createHash('sha256').update(bytes).digest('base64')}`;

async function boundedFile(path: string, limit: number): Promise<Buffer> {
  const info = await lstat(path);
  if (!info.isFile() || info.size > limit) throw usageError(`${path} is not a file within the ${limit}-byte limit.`, 'KIT_INVALID');
  const bytes = await readFile(path);
  if (bytes.length > limit) throw usageError(`${path} exceeds the ${limit}-byte limit.`, 'KIT_INVALID');
  return bytes;
}

async function readIndex(root: string): Promise<KitIndex> {
  let text: Buffer;
  try { text = await boundedFile(join(root, 'index.json'), 16 * 1024 * 1024); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { version: '1', assets: [] };
    throw error;
  }
  let value: unknown;
  try { value = JSON.parse(text.toString('utf8')); }
  catch { throw usageError('The guests index is not JSON.', 'KIT_INVALID'); }
  if (!value || typeof value !== 'object' || !('assets' in value) || !Array.isArray(value.assets)
    || value.assets.some(row => !row || typeof row !== 'object' || typeof row.id !== 'string' || typeof row.type !== 'string' || !Array.isArray(row.formats))) {
    throw usageError('The guests index must contain catalog asset entries.', 'KIT_INVALID');
  }
  return value as KitIndex;
}

function asset(rootName: string, kit: PartnerKitV1, surface: string, format: string, bytes: Uint8Array, name: string): KitAsset {
  return {
    id: `${rootName}/${kit.id}/${surface}`, name,
    type: surface === 'kit' ? PARTNER_KIT_ASSET_TYPE : format === 'svg' ? 'vector' : 'raster',
    version: '1.0.0', tier: 'catalog',
    formats: [{ format, url: `/catalog/packs/${rootName}/${kit.id}/${surface}.${format}`, checksum: sri(bytes), size: bytes.byteLength }],
  };
}

function markRecord(kit: PartnerKitV1, mark: BrandPageKitMark): CreativeWorkRecordV1 {
  return {
    id: mark.logo.id, title: mark.logo.name,
    creators: [{ name: kit.label, role: 'publisher' }],
    ...(/^https?:\/\//i.test(mark.source) ? { sourceUrl: mark.source } : {}),
    revision: kit.source?.revision, sourceHash: `sha256:${hash(mark.bytes)}`,
    rights: [{
      declaration: 'licence not recorded', assertedBy: 'exporter', evidence: 'manifest', status: 'missing',
      ...(kit.usage?.statement === undefined ? {} : { notices: [kit.usage.statement] }),
      ...(kit.usage?.url === undefined ? {} : { url: kit.usage.url }),
    }],
  };
}

async function isLocalFolderKit(source: string): Promise<boolean> {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(source)) return false;
  const abs = resolve(source);
  const info = await lstat(abs).catch(() => null);
  if (!info) return false;
  if (info.isFile()) return true;
  if (!info.isDirectory()) return false;
  const hasBrandPage = await lstat(join(abs, 'brand.json')).then(s => s.isFile()).catch(() => false);
  if (hasBrandPage) return false;
  return lstat(join(abs, 'kit.json')).then(s => s.isFile()).catch(() => false);
}

/** Prepare and verify every source file before writing; refuse an existing id or directory. */
export async function addKit(source: string, root: string): Promise<PartnerKitV1> {
  root = resolve(root);
  const rootName = basename(root);
  const { kit, marks } = (await isLocalFolderKit(source))
    ? await readFolderKit(source, rootName)
    : await readBrandPageKit(source, rootName);
  const files: Array<{ name: string; bytes: Uint8Array }> = [];
  const rows: KitAsset[] = [];
  for (const mark of marks) {
    const format = extname(mark.logo.path).slice(1).toLowerCase();
    if (!['svg', 'png', 'jpg', 'jpeg', 'webp', 'avif'].includes(format)) throw usageError(`Unsupported mark format: ${format}.`, 'KIT_INVALID');
    files.push({ name: `${mark.surface}.${format}`, bytes: mark.bytes });
    rows.push({
      ...asset(rootName, kit, mark.surface, format, mark.bytes, mark.logo.name),
      meta: { source: { kind: kit.source?.kind ?? 'brand-page', reference: mark.source, id: mark.logo.id, revision: kit.source?.revision },
        ...(kit.usage === undefined ? {} : { usage: kit.usage }),
        ...(mark.logo.licence === undefined ? {} : { sourceLicence: mark.logo.licence }) },
      rights: { works: [markRecord(kit, mark)] },
    });
  }
  const kitBytes = new TextEncoder().encode(jsonBytes(kit));
  if (kitBytes.byteLength > PARTNER_KIT_MAX_BYTES) throw usageError('The kit exceeds the kit byte limit.', 'KIT_INVALID');
  files.push({ name: 'kit.json', bytes: kitBytes });
  rows.push(asset(rootName, kit, 'kit', 'json', kitBytes, kit.label));
  await mkdir(root, { recursive: true });
  if (!(await lstat(root)).isDirectory()) throw usageError('The guests root must be a directory, not a link.', 'KIT_INVALID');
  const lockPath = join(root, '.kit-add.lock');
  const lock = await open(lockPath, 'wx').catch(error => {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw usageError('The guests root is already being written.', 'KIT_BUSY');
    throw error;
  });
  let stage: string | undefined;
  let placed = false;
  const target = join(root, kit.id);
  try {
    const index = await readIndex(root);
    if (index.assets.some(row => rows.some(next => next.id === row.id)) || await lstat(target).catch(error => {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    })) throw usageError(`The kit ${kit.id} already exists.`, 'KIT_EXISTS');
    stage = await mkdtemp(join(root, '.kit-'));
    const stagedKit = join(stage, kit.id);
    await mkdir(stagedKit);
    for (const file of files) await writeFile(join(stagedKit, file.name), file.bytes, { flag: 'wx' });
    await writeFile(join(stage, 'index.json'), jsonBytes({ ...index, assets: [...index.assets, ...rows] }), { flag: 'wx' });
    await rename(stagedKit, target);
    placed = true;
    await rename(join(stage, 'index.json'), join(root, 'index.json'));
    placed = false;
    return kit;
  } finally {
    if (placed) await rm(target, { recursive: true, force: true });
    if (stage) await rm(stage, { recursive: true, force: true });
    await lock.close();
    await rm(lockPath);
  }
}

async function kitFromAsset(root: string, row: KitAsset): Promise<PartnerKitV1> {
  const format = row.formats.find(file => file.format === 'json');
  const prefix = `/catalog/packs/${basename(root)}/`;
  if (!format || typeof format.url !== 'string' || !format.url.startsWith(prefix)) throw usageError(`The kit ${row.id} has no local JSON file.`, 'KIT_INVALID');
  const relative = format.url.slice(prefix.length);
  if (!relative.split('/').every(part => /^[a-z0-9][a-z0-9.-]*$/.test(part) && part !== '..')) throw usageError('The kit path is invalid.', 'KIT_INVALID');
  const file = join(root, relative);
  if (!(await realpath(file)).startsWith(await realpath(root) + sep)) throw usageError('The kit path leads outside its root.', 'KIT_INVALID');
  const bytes = await boundedFile(file, PARTNER_KIT_MAX_BYTES);
  if (sri(bytes) !== format.checksum) throw usageError(`The kit ${row.id} does not match its checksum.`, 'KIT_INVALID');
  const result = checkPartnerKit(bytes.toString('utf8'));
  if (!result.ok) throw usageError(result.issues[0]!.message, 'KIT_INVALID');
  if (row.id !== `${basename(root)}/${result.kit.id}/kit`) throw usageError('The kit id does not match its asset entry.', 'KIT_INVALID');
  return result.kit;
}

/** Load a stored partner kit by id from a guests root directory, or null if absent. */
export async function loadGuestKitById(id: string, guestsDir = 'guests'): Promise<PartnerKitV1 | null> {
  const root = resolve(guestsDir);
  const rows = (await readIndex(root)).assets.filter(row => row.type === PARTNER_KIT_ASSET_TYPE);
  const row = rows.find(entry => entry.id === id || entry.id === `${basename(root)}/${id}/kit`);
  if (!row) return null;
  return kitFromAsset(root, row);
}

export async function kitCli(positionals: string[], flags: Record<string, string>, json: boolean): Promise<void> {
  refuseUnknownFlags('kit', flags, ['out-dir']);
  if (flags['out-dir'] === '') throw usageError('--out-dir needs a value.', 'MISSING_FLAG_VALUE');
  const root = resolve(flags['out-dir'] ?? 'guests');
  const [verb, argument] = positionals;
  let result: PartnerKitV1 | PartnerKitV1[];
  if (verb === 'add' && argument && positionals.length === 2) result = await addKit(argument, root);
  else if ((verb === 'list' && positionals.length === 1) || (verb === 'show' && argument && positionals.length === 2)) {
    const rows = (await readIndex(root)).assets.filter(row => row.type === PARTNER_KIT_ASSET_TYPE);
    if (verb === 'list') {
      result = [];
      for (const row of rows) result.push(await kitFromAsset(root, row));
    } else {
      const row = rows.find(entry => entry.id === argument || entry.id === `${basename(root)}/${argument}/kit`);
      if (!row) throw usageError(`No kit ${argument} in ${root}.`, 'KIT_NOT_FOUND');
      result = await kitFromAsset(root, row);
    }
  } else throw usageError('usage: lolly kit add <page or folder> | list | show <id> [--out-dir=guests]', 'BAD_USAGE');
  if (json) await emitResult(result);
  else await writeOut(jsonBytes(result));
}
