// SPDX-License-Identifier: MPL-2.0
/**
 * Reads a folder on disk as a library: photos, 3D files, fonts, artwork, sound and
 * video, with the same facts the web Assets view keeps for an upload (pixels, date
 * taken, millimetres, typeface). Nothing is copied, changed or indexed: the folder
 * is the library.
 *
 * Only a file's first bytes are read for pictures, so a folder of camera originals
 * lists quickly. A 3D file is read whole because its size is in its vertices. Files
 * are compared byte for byte only when `duplicates` is asked for, and then only
 * against others of the same length.
 */
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, readFile, readdir, stat } from 'node:fs/promises';
import { basename, extname, join, relative, sep } from 'node:path';
import { extractFileMetadata } from '../../../engine/src/file-metadata.ts';
import { imageDimensions } from '../../../engine/src/penpot-file.ts';
import { fontMetadata } from './font-metadata.ts';

export type LibraryKind = 'raster' | 'vector' | 'model' | 'font' | 'audio' | 'video' | 'lut' | 'document';

export interface LibraryEntry {
  /** Absolute path. */
  path: string;
  /** Path inside the folder, with forward slashes. */
  id: string;
  name: string;
  type: LibraryKind;
  format: string;
  bytes: number;
  modified: string;
  width?: number;
  height?: number;
  /** The camera's date, as `YYYY-MM-DD HH:MM:SS`. */
  taken?: string;
  /** Width, depth and height of a 3D file. */
  millimetres?: [number, number, number];
  family?: string;
  weight?: string;
  style?: string;
  /** The first file in the listing with exactly the same bytes. */
  duplicateOf?: string;
}

const KINDS: Record<LibraryKind, string> = {
  raster: 'jpg jpeg png gif webp avif jxl heic heif tif tiff bmp dng cr2 cr3 nef nrw arw orf rw2 raf pef exr hdr',
  vector: 'svg',
  model: 'stl obj 3mf glb gltf',
  font: 'ttf otf woff woff2',
  audio: 'mp3 wav flac ogg oga opus m4a aac mid midi',
  video: 'mp4 mov webm mkv mxf',
  lut: 'cube',
  document: 'pdf ai pptx docx lolly',
};
const KIND_OF = new Map(Object.entries(KINDS).flatMap(([kind, list]) => list.split(' ').map(ext => [ext, kind as LibraryKind] as const)));
export const LIBRARY_KINDS = Object.keys(KINDS) as LibraryKind[];

/** Enough for a JPEG's EXIF block and the frame header after an embedded preview. */
const HEAD = 512 * 1024;
const MODEL_MAX = 256 * 1024 * 1024;
const FONT_MAX = 32 * 1024 * 1024;
export const LIBRARY_MAX_FILES = 100_000;

async function readHead(path: string, size: number): Promise<Uint8Array> {
  const file = await open(path, 'r');
  try {
    const bytes = new Uint8Array(Math.min(size, HEAD));
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    return bytes.subarray(0, bytesRead);
  } finally { await file.close(); }
}

type Size = [number, number, number];
interface Box { min: number[]; max: number[] }
const emptyBox = (): Box => ({ min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
const grow = (box: Box, axis: number, value: number): void => {
  if (value < box.min[axis]!) box.min[axis] = value;
  if (value > box.max[axis]!) box.max[axis] = value;
};
const sizeOf = (box: Box): Size | undefined => {
  const size = box.max.map((value, i) => Math.round((value - box.min[i]!) * 10) / 10) as Size;
  return size.every(value => Number.isFinite(value) && value >= 0) ? size : undefined;
};
function eachVertex(text: string, pattern: RegExp, box: Box): void {
  for (const hit of text.matchAll(pattern)) for (let i = 0; i < 3; i++) grow(box, i, Number(hit[i + 1]));
}

/** An STL's size, binary or text. Slicers read its numbers as millimetres. */
export function stlSize(bytes: Uint8Array): Size | undefined {
  const box = emptyBox();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = bytes.length >= 84 ? view.getUint32(80, true) : 0;
  if (count && 84 + count * 50 === bytes.length) {
    for (let t = 0; t < count; t++) for (let v = 0; v < 9; v++) grow(box, v % 3, view.getFloat32(84 + t * 50 + 12 + v * 4, true));
  } else eachVertex(new TextDecoder().decode(bytes), /^\s*vertex\s+(\S+)\s+(\S+)\s+(\S+)/gm, box);
  return sizeOf(box);
}

/** An OBJ's size. The format states no unit; print tools write millimetres. */
export function objSize(bytes: Uint8Array): Size | undefined {
  const box = emptyBox();
  eachVertex(new TextDecoder().decode(bytes), /^\s*v\s+(\S+)\s+(\S+)\s+(\S+)/gm, box);
  // Y is up in an OBJ, so depth is the third number.
  const size = sizeOf(box);
  return size && [size[0], size[2], size[1]];
}

async function facts(entry: LibraryEntry): Promise<Partial<LibraryEntry>> {
  if (entry.type === 'raster' || entry.type === 'vector') {
    const head = await readHead(entry.path, entry.bytes);
    const size = imageDimensions(head, entry.type === 'vector' ? 'image/svg+xml' : undefined);
    const taken = entry.type === 'raster' ? extractFileMetadata(head).fields.find(field => field.label === 'Taken')?.value : undefined;
    return {
      ...(size && size.w > 0 && size.h > 0 ? { width: size.w, height: size.h } : {}),
      ...(taken ? { taken: taken.replace(/^(\d{4})[:/](\d\d)[:/]/, '$1-$2-') } : {}),
    };
  }
  if (entry.type === 'font' && entry.bytes <= FONT_MAX) {
    const { family, weight, style } = await fontMetadata(new Uint8Array(await readFile(entry.path)));
    return { family, weight, style };
  }
  if ((entry.format === 'stl' || entry.format === 'obj') && entry.bytes <= MODEL_MAX) {
    const bytes = new Uint8Array(await readFile(entry.path));
    const millimetres = entry.format === 'stl' ? stlSize(bytes) : objSize(bytes);
    return millimetres ? { millimetres } : {};
  }
  return {};
}

const hashFile = (path: string): Promise<string> => new Promise((resolve, reject) => {
  const hash = createHash('sha256');
  createReadStream(path).on('error', reject).on('data', chunk => hash.update(chunk)).on('end', () => resolve(hash.digest('hex')));
});

/** Runs `work` over `items` a few at a time: a disk gains nothing from hundreds of open files. */
async function pooled<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(8, items.length) }, async () => { while (next < items.length) await work(items[next++]!); }));
}

export interface ReadLibraryOptions {
  /** Off gives names, kinds and bytes only. */
  details?: boolean;
  duplicates?: boolean;
  type?: LibraryKind;
}

/** Every file Lolly can use under `root`, in path order. Hidden folders and links are skipped. */
export async function readLibraryFolder(root: string, opts: ReadLibraryOptions = {}): Promise<LibraryEntry[]> {
  const paths: string[] = [];
  const walk = async (dir: string): Promise<void> => {
    const rows = await readdir(dir, { withFileTypes: true });
    for (const row of rows.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) {
      if (row.name.startsWith('.') || row.name === '__MACOSX' || row.name === 'node_modules') continue;
      const path = join(dir, row.name);
      if (row.isDirectory()) {
        // A folder this account may not open is left out rather than ending the listing.
        await walk(path).catch((error: NodeJS.ErrnoException) => { if (!error.code) throw error; });
      } else if (row.isFile()) {
        const kind = KIND_OF.get(extname(row.name).slice(1).toLowerCase());
        if (kind && (!opts.type || kind === opts.type)) paths.push(path);
        if (paths.length > LIBRARY_MAX_FILES) throw new Error(`That folder has more than ${LIBRARY_MAX_FILES} files. Choose a folder inside it.`);
      }
    }
  };
  await walk(root);
  const found = new Map<string, LibraryEntry>();
  await pooled(paths, async path => {
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) return;
    const format = extname(path).slice(1).toLowerCase();
    const entry: LibraryEntry = {
      path, id: relative(root, path).split(sep).join('/'), name: basename(path), type: KIND_OF.get(format)!, format,
      bytes: info.size, modified: info.mtime.toISOString(),
    };
    // A damaged file is still a file in the folder: it is listed without its facts.
    if (opts.details !== false) Object.assign(entry, await facts(entry).catch(() => ({})));
    found.set(path, entry);
  });
  const entries = paths.flatMap(path => found.get(path) ?? []);
  if (opts.duplicates) await markDuplicates(entries);
  return entries;
}

async function markDuplicates(entries: LibraryEntry[]): Promise<void> {
  const bySize = new Map<number, LibraryEntry[]>();
  for (const entry of entries) {
    if (!entry.bytes) continue;
    const group = bySize.get(entry.bytes);
    if (group) group.push(entry); else bySize.set(entry.bytes, [entry]);
  }
  const hashes = new Map<LibraryEntry, string>();
  await pooled([...bySize.values()].filter(group => group.length > 1).flat(), async entry => {
    const hash = await hashFile(entry.path).catch(() => '');
    if (hash) hashes.set(entry, hash);
  });
  const first = new Map<string, LibraryEntry>();
  for (const entry of entries) {
    const hash = hashes.get(entry);
    if (!hash) continue;
    const same = first.get(hash);
    if (same) entry.duplicateOf = same.id; else first.set(hash, entry);
  }
}

export const LIBRARY_SORTS = ['name', 'taken', 'modified', 'size'] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];

/** Name goes A to Z; the rest put the newest or the largest first. */
export function sortLibrary(entries: readonly LibraryEntry[], by: LibrarySort): LibraryEntry[] {
  const out = [...entries];
  if (by === 'taken') return out.sort((a, b) => (b.taken ?? '').localeCompare(a.taken ?? ''));
  if (by === 'modified') return out.sort((a, b) => b.modified.localeCompare(a.modified));
  if (by === 'size') return out.sort((a, b) => b.bytes - a.bytes);
  return out;
}

export const libraryText = (entry: LibraryEntry): string =>
  `${entry.id} ${entry.type} ${entry.format} ${entry.family ?? ''} ${entry.taken ?? ''}`.toLowerCase();

/** The one line of facts after a file's name, for a terminal. */
export function libraryFacts(entry: LibraryEntry): string {
  const mb = entry.bytes / 1024 / 1024;
  return [
    entry.width ? `${entry.width} × ${entry.height}` : '',
    entry.millimetres ? `${entry.millimetres.join(' × ')} mm` : '',
    entry.family ? [entry.family, entry.weight, entry.style === 'normal' ? '' : entry.style].filter(Boolean).join(' ') : '',
    entry.taken ? `taken ${entry.taken.slice(0, 10)}` : '',
    mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(entry.bytes / 1024))} KB`,
    entry.duplicateOf ? `same as ${entry.duplicateOf}` : '',
  ].filter(Boolean).join(' · ');
}
