// SPDX-License-Identifier: MPL-2.0
/**
 * Local picture files into `blocks` rows (plan 334, decision 4).
 *
 * A blocks input that declares `dropToAdd: { field, accept }` takes a pile of files
 * in the web shell: each dropped file becomes one row, with the file in the named
 * asset field and every other field at its default. This module is the CLI twin, so
 * `lolly run logo-wall logos/*.png --output=wall.svg` builds a wall. Files arrive
 * three ways, all appended in this order:
 *
 *   1. positional arguments after the tool id (a shell glob), when the tool has
 *      exactly one dropToAdd input;
 *   2. `--<input>-file=<path>`, repeatable; `-` reads one file's bytes from stdin;
 *   3. `--<input>-files=<list>`, a file holding one path per line, or the same
 *      list on stdin with `-` (`ls logos/*.svg | lolly run logo-wall --logos-files=-`).
 *
 * Each file is read into the baked, in-memory asset ref a web upload produces (the
 * bytes ride in a data: URL), so the renderer resolves it through the same asset
 * path as any other picture. The rows go after any the run already has
 * (`--logos=…`, `--logos-data=rows.csv`), as a drop adds to a list.
 *
 * `--<input>-from=<page>`, repeatable, takes one row from a brand page somebody
 * published: an address or a folder (plan 351 B4). The page's current logo for the
 * surface goes in the row and its usage statement is reported to the person running the
 * command. Only argv can ask for this: a link cannot make this computer fetch an address.
 *
 * `bakeLocalBlockAssets` also reads a path written INTO a row, such as a `logo`
 * column in a CSV or `--logos='[{"logo":"./a.png"}]'`, from disk, the way a
 * top-level `--logo=./brand.png` is. Two rules keep that read to what the person
 * running the command asked for: a file is read only when its bytes are a picture
 * (a CSV someone sent cannot pull `~/.aws/credentials` into the exported SVG), and a
 * path inside a link (a pasted lolly.tools URL, a `z=` or `zx=` state) is refused,
 * because a link cannot choose files on the computer that opens the link.
 */

import { open, readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { isSvgDocument, SVG_SNIFF_BYTES } from '@lolly-tools/node-shell/format-sniff';
import { looksLikeCameraRaw } from '@lolly-tools/node-shell/camera-raw';
import { BRAND_MEMBER_STATES, brandMembersOf, memberMarkForGround } from '../../../engine/src/brand-members.ts';
import { CAMERA_RAW_MIME, developRawPhoto } from './camera-raw.ts';
import { refused, usageError } from './exit-codes.ts';

/** The parts of a blocks sub-field this module reads. */
interface FieldLike {
  id: string;
  type?: string;
  default?: unknown;
  min?: number;
  options?: ReadonlyArray<{ value: unknown }>;
}

/** The parts of a manifest input this module reads. */
export interface DropInputLike {
  id: string;
  type?: string;
  label?: string;
  fields?: readonly FieldLike[];
  dropToAdd?: { field: string; accept?: string };
}

/** Every blocks input that takes dropped files into a declared asset field. */
export function dropToAddInputs(manifest: { inputs?: readonly DropInputLike[] }): DropInputLike[] {
  return (manifest.inputs ?? []).filter((input) => input.type === 'blocks'
    && !!input.dropToAdd?.field
    && (input.fields ?? []).some((f) => f.id === input.dropToAdd!.field && f.type === 'asset'));
}

/** The two flags a dropToAdd input takes: one file each, and a list of paths. */
export function dropFlags(inputId: string): { one: string; list: string } {
  return { one: `${inputId}-file`, list: `${inputId}-files` };
}

const EXT_MIME: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.jxl': 'image/jxl',
  '.bmp': 'image/bmp', '.tif': 'image/tiff', '.tiff': 'image/tiff', '.heic': 'image/heic',
};

/**
 * A picture's MIME type, read from its leading bytes. The file name only tells AVIF
 * from HEIC, which share one container; a file whose bytes are not a picture is
 * `application/octet-stream` whatever it is called, so `notes.png` holding text is
 * not taken for a picture. An SVG is a file whose root element is `<svg>`, found
 * past an XML declaration, comments and a DOCTYPE (`isSvgDocument`), so a legacy
 * Illustrator export with a long ENTITY block is still a picture.
 */
export function imageMime(name: string, bytes: Uint8Array): string {
  const b = bytes;
  // Whole signatures, not short prefixes: a text file that starts "BM" or "GIF"
  // (BMW_API_TOKEN=..., GIFT_CARD=...) must never pass for a picture.
  if (startsWith(b, PNG_SIG)) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && (b[3] ?? 0) >= 0xc0) return 'image/jpeg';
  if (startsWith(b, ascii('GIF87a')) || startsWith(b, ascii('GIF89a'))) return 'image/gif';
  if (startsWith(b, ascii('RIFF')) && startsWith(b.subarray(8), ascii('WEBP'))) return 'image/webp';
  if (startsWith(b.subarray(4), ascii('ftyp')) && HEIF_BRANDS.has(String.fromCharCode(...b.subarray(8, 12)))) {
    return EXT_MIME[extname(name).toLowerCase()] === 'image/heic' ? 'image/heic' : 'image/avif';
  }
  if ((b[0] === 0xff && b[1] === 0x0a) || startsWith(b, JXL_BOX)) return 'image/jxl';
  if (isBmpHeader(b)) return 'image/bmp';
  // A camera raw file is TIFF-structured (or RAF, CR3): the file is developed into a picture before a tool sees the bytes.
  if (looksLikeCameraRaw(b, name)) return CAMERA_RAW_MIME;
  if (isTiffHeader(b)) return 'image/tiff';
  if (isSvgDocument(b)) return 'image/svg+xml';
  return 'application/octet-stream';
}

const ascii = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0));
const PNG_SIG = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const JXL_BOX = Uint8Array.of(0, 0, 0, 0x0c, 0x4a, 0x58, 0x4c, 0x20, 0x0d, 0x0a, 0x87, 0x0a);
const HEIF_BRANDS = new Set(['avif', 'avis', 'heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1']);
/** The BITMAPINFOHEADER family's sizes: core, info, the v2 to v5 headers and OS/2 v2. */
const BMP_DIB_SIZES = new Set([12, 40, 52, 56, 64, 108, 124]);

function startsWith(b: Uint8Array, sig: Uint8Array): boolean {
  if (b.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) if (b[i] !== sig[i]) return false;
  return true;
}
const u32le = (b: Uint8Array, at: number): number => (b[at]! | (b[at + 1]! << 8) | (b[at + 2]! << 16) | (b[at + 3]! << 24)) >>> 0;
const u32be = (b: Uint8Array, at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;

/** "BM", four reserved bytes that are zero, and a known DIB header size. */
function isBmpHeader(b: Uint8Array): boolean {
  if (b.length < 26 || b[0] !== 0x42 || b[1] !== 0x4d) return false;
  if (b[6] !== 0 || b[7] !== 0 || b[8] !== 0 || b[9] !== 0) return false;
  return BMP_DIB_SIZES.has(u32le(b, 14));
}

/** "II*\0" or "MM\0*" with a first directory offset past the 8-byte header. */
function isTiffHeader(b: Uint8Array): boolean {
  if (b.length < 8) return false;
  if (b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0) return u32le(b, 4) >= 8;
  if (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && b[3] === 0x2a) return u32be(b, 4) >= 8;
  return false;
}

/** The leading bytes of a file, enough for `imageMime` to sniff (an SVG's root
 *  element can sit after a long prolog). */
async function headBytes(path: string): Promise<Uint8Array> {
  const fh = await open(path, 'r');
  try {
    const buf = new Uint8Array(SVG_SNIFF_BYTES);
    const { bytesRead } = await fh.read(buf, 0, buf.length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

/**
 * A file's picture MIME type by `imageMime`, from at most its first
 * `SVG_SNIFF_BYTES`, so a file is known to be a picture before all of it is read.
 * `application/octet-stream` means the file is not a picture. The TUI's CSV
 * import and typed picture paths use the same check.
 */
export async function pictureFileMime(path: string): Promise<string> {
  return imageMime(basename(path), await headBytes(path));
}

/** Whether a MIME type passes a dropToAdd `accept` filter, the web shell's rule. */
export function acceptsMime(accept: string | undefined, mime: string): boolean {
  const filter = (accept || 'image/*').trim().toLowerCase();
  if (!filter || filter === '*' || filter === '*/*') return true;
  const t = mime.toLowerCase();
  return filter.split(',').some((a) => {
    const want = a.trim();
    return want.endsWith('/*') ? t.startsWith(want.slice(0, -1)) : t === want;
  });
}

/** One picture's bytes as the baked asset ref a web upload produces. */
export async function bakedImageRef(name: string, bytes: Uint8Array, mime: string): Promise<Record<string, unknown>> {
  if (mime === CAMERA_RAW_MIME) {
    const developed = await developRawPhoto(name, bytes);
    if (developed) ({ name, bytes, mime } = developed);
    else mime = 'image/tiff';
  }
  const isVec = mime === 'image/svg+xml';
  const { prepareJxlAsset } = await import('@lolly-tools/node-shell/jxl-asset');
  return await prepareJxlAsset({
    source: 'user',
    id: name,
    type: isVec ? 'vector' : 'raster',
    format: isVec ? 'svg' : (mime.split('/')[1] || 'png'),
    url: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,
    meta: { baked: true, name },
  } as Parameters<typeof prepareJxlAsset>[0], bytes) as unknown as Record<string, unknown>;
}

/** A fresh row: every declared field at its default (the web's newBlockRow rule). */
function newRow(fields: readonly FieldLike[]): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.default !== undefined) row[f.id] = f.default;
    else if (f.type === 'number') row[f.id] = f.min ?? 0;
    else if (f.type === 'select') row[f.id] = f.options?.[0]?.value ?? '';
    else if (f.type === 'boolean') row[f.id] = false;
    else if (f.type === 'asset') row[f.id] = null;
    else row[f.id] = '';
  }
  return row;
}

/** A source the rows are built from: a path on disk, or bytes already read. */
interface DropSource { label: string; path?: string; bytes?: Uint8Array }

/** Split a path list: one path per line, blank lines and `#` comments skipped. */
export function parsePathList(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
}

/**
 * Append one row per file to every dropToAdd input that was given files, mutating
 * `values`. Returns how many rows each input gained, for the run's note line.
 *
 * Refuses (exit 2) a file that cannot be read, a file the input's `accept` filter
 * would not take in the web shell, positional files for a tool with no dropToAdd
 * input or with more than one, and an empty stdin list.
 */
export async function appendDroppedFiles(opts: {
  manifest: { id: string; inputs?: readonly DropInputLike[] };
  params: Record<string, string>;
  repeated?: Record<string, string[]>;
  positionals?: readonly string[];
  values: Record<string, unknown>;
  readStdin: () => Promise<Buffer>;
  cwd?: string;
  onMissing?: (asset: { inputId: string; id: string }) => void;
}): Promise<Array<{ inputId: string; added: number }>> {
  const { manifest, params, repeated = {}, positionals = [], values, readStdin } = opts;
  const cwd = opts.cwd ?? process.cwd();
  const inputs = dropToAddInputs(manifest);
  if (positionals.length && inputs.length !== 1) {
    if (!inputs.length) {
      throw usageError(
        `"${manifest.id}" has no input that takes files as arguments, so it cannot use ${positionals.map((p) => `"${p}"`).join(', ')}. Nothing was rendered.`,
        'UNEXPECTED_ARGUMENT',
      );
    }
    throw usageError(
      `"${manifest.id}" has ${inputs.length} inputs that take files (${inputs.map((i) => i.id).join(', ')}), so files given as arguments have no single home. ` +
      `Use ${inputs.map((i) => `--${dropFlags(i.id).one}=<path>`).join(' or ')}.`,
      'AMBIGUOUS_ARGUMENT',
    );
  }
  const all = (key: string): string[] => repeated[key] ?? (params[key] !== undefined ? [params[key]!] : []);
  const out: Array<{ inputId: string; added: number }> = [];
  for (const input of inputs) {
    const { one, list } = dropFlags(input.id);
    const sources: DropSource[] = [];
    if (inputs.length === 1) for (const p of positionals) sources.push({ label: p, path: p });
    for (const p of all(one)) {
      if (p === '-') {
        const buf = await readStdin();
        if (!buf.length) throw usageError(`--${one}=- reads one picture from stdin, but stdin was empty.`, 'EMPTY_STDIN');
        sources.push({ label: 'stdin', bytes: new Uint8Array(buf) });
      } else if (!p || p === '1') {
        throw usageError(`--${one} needs a path: write --${one}=<picture>.`, 'MISSING_FLAG_VALUE');
      } else sources.push({ label: p, path: p });
    }
    for (const p of all(list)) {
      if (!p || p === '1') throw usageError(`--${list} needs a value: a file with one path per line, or - for stdin.`, 'MISSING_FLAG_VALUE');
      let text: string;
      if (p === '-') {
        text = (await readStdin()).toString('utf8');
        if (!text.trim()) throw usageError(`--${list}=- reads one path per line from stdin, but stdin was empty.`, 'EMPTY_STDIN');
      } else {
        try { text = await readFile(resolve(cwd, p), 'utf8'); }
        catch (e) { throw usageError(`--${list}: cannot read the path list "${p}" (${(e as Error).message}).`, 'INPUT_UNREADABLE'); }
      }
      for (const path of parsePathList(text)) sources.push({ label: path, path });
    }
    if (!sources.length) continue;

    const fields = input.fields ?? [];
    const field = input.dropToAdd!.field;
    const rows: Record<string, unknown>[] = [];
    for (const src of sources) {
      let bytes = src.bytes;
      let name = 'stdin';
      if (src.path !== undefined) {
        const abs = resolve(cwd, src.path);
        try { bytes = new Uint8Array(await readFile(abs)); }
        catch (e) {
          if ((e as NodeJS.ErrnoException).code === 'ENOENT' && opts.onMissing) {
            opts.onMissing({ inputId: `${input.id}.${field}`, id: src.label });
            continue;
          }
          throw usageError(`${input.id}: cannot read "${src.label}" (${(e as Error).message}). Nothing was rendered.`, 'INPUT_UNREADABLE');
        }
        name = basename(abs);
      }
      const mime = imageMime(name, bytes!);
      if (!acceptsMime(input.dropToAdd!.accept, mime)) {
        throw usageError(
          `${input.id}: "${src.label}" is ${mime === 'application/octet-stream' ? 'not a picture this shell recognises' : mime}, and ${input.id} takes ${input.dropToAdd!.accept || 'image/*'}. Nothing was rendered.`,
          'BAD_FLAG_VALUE',
        );
      }
      const row = newRow(fields);
      row[field] = await bakedImageRef(name, bytes!, mime);
      rows.push(row);
    }
    const base = Array.isArray(values[input.id]) ? values[input.id] as unknown[] : [];
    values[input.id] = [...base, ...rows];
    out.push({ inputId: input.id, added: rows.length });
  }
  return out;
}

/** Every flag a dropToAdd input adds, so `unknownFlags` and the docs read one list. */
export const dropFromFlags = (id: string): { from: string; surface: string } => ({ from: `${id}-from`, surface: `${id}-surface` });

/** What a brand page said when one of its logos became a row. Text here is the publisher's, shown as data. */
export interface BrandPageRowReport {
  inputId: string;
  source: string;
  name: string;
  logo: string;
  surface: 'light' | 'dark';
  revision: string;
  publishedVersion?: string;
  usage?: { statement?: string; contact?: string; url?: string };
}

const unsafeInTerminal = (code: number): boolean => (code < 0x20 && code !== 0x09 && code !== 0x0a)
  || (code >= 0x7f && code <= 0x9f)
  || (code >= 0x202a && code <= 0x202e)
  || (code >= 0x2066 && code <= 0x2069);

/** Publisher text on its way to a terminal: no control characters, so it cannot move the cursor or restyle anything. */
export function terminalSafe(raw: string, max = 2000): string {
  return Array.from(raw).filter(ch => !unsafeInTerminal(ch.codePointAt(0)!)).join('').slice(0, max);
}

/** A literal colour's reading, for choosing a logo. A token or anything else gives null. */
function surfaceOfColour(value: unknown): 'light' | 'dark' | null {
  const hit = typeof value === 'string' ? /^#?([0-9a-f]{6})$/i.exec(value.trim()) : null;
  if (!hit) return null;
  const n = Number.parseInt(hit[1]!, 16);
  const luma = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return luma < 0.5 ? 'dark' : 'light';
}

/**
 * Rows from published brand pages. The surface is `--<input>-surface=light|dark`, or
 * what a literal `background` value says, or light. A token background stays light, since
 * this runs before tokens resolve, and the flag settles it either way.
 */
export async function appendBrandPageLogos(opts: {
  manifest: { id: string; inputs?: readonly DropInputLike[] };
  params: Record<string, string>;
  repeated?: Record<string, string[]>;
  values: Record<string, unknown>;
  linkParams?: ReadonlySet<string>;
  fetchImpl?: typeof fetch;
}): Promise<BrandPageRowReport[]> {
  const { manifest, params, repeated = {}, values, linkParams } = opts;
  const out: BrandPageRowReport[] = [];
  for (const input of dropToAddInputs(manifest)) {
    const { from, surface: surfaceFlag } = dropFromFlags(input.id);
    const sources = (repeated[from] ?? (params[from] !== undefined ? [params[from]!] : [])).filter(s => s !== 'members');
    if (!sources.length) continue;
    if (linkParams?.has(from)) {
      throw refused(`--${from} came from a link, and a link cannot make this computer read an address or a folder. Pass it on the command line.`, 'LINK_LOCAL_PATH');
    }
    const asked = params[surfaceFlag];
    if (asked !== undefined && asked !== 'light' && asked !== 'dark') {
      throw usageError(`--${surfaceFlag} takes light or dark, not "${asked}".`, 'BAD_FLAG_VALUE');
    }
    const surface = (asked as 'light' | 'dark' | undefined) ?? surfaceOfColour(params.background) ?? 'light';
    const { readBrandPage, readBrandPageLogo, BrandPageReadError } = await import('@lolly-tools/node-shell/brand-page-read');
    const rows: Record<string, unknown>[] = [];
    for (const source of sources) {
      if (!source || source === '1') throw usageError(`--${from} needs a value: the address or folder of a brand page.`, 'MISSING_FLAG_VALUE');
      try {
        const page = await readBrandPage(source, opts.fetchImpl ? { fetchImpl: opts.fetchImpl } : {});
        const logo = page.logo(surface);
        if (!logo) throw usageError(`${source} publishes no logo${page.manifest.logos ? '' : ', or was published before pages listed their logos'}, so there is nothing to take. Nothing was rendered.`, 'INPUT_UNREADABLE');
        const bytes = await readBrandPageLogo(page, logo);
        const name = basename(logo.path);
        const mime = imageMime(name, bytes);
        if (!acceptsMime(input.dropToAdd!.accept, mime)) throw usageError(`${input.id}: ${source} gave ${logo.path}, which is ${mime}, and ${input.id} does not take that.`, 'BAD_FLAG_VALUE');
        const row = newRow(input.fields ?? []);
        row[input.dropToAdd!.field] = await bakedImageRef(name, bytes, mime);
        rows.push(row);
        const { manifest: m } = page;
        out.push({
          inputId: input.id, source, name: terminalSafe(m.name, 200), logo: terminalSafe(logo.id, 200), surface, revision: m.revision,
          ...(m.publishedVersion ? { publishedVersion: terminalSafe(m.publishedVersion, 200) } : {}),
          ...(m.usage ? { usage: {
            ...(m.usage.statement ? { statement: terminalSafe(m.usage.statement) } : {}),
            ...(m.usage.contact ? { contact: terminalSafe(m.usage.contact, 400) } : {}),
            ...(m.usage.url ? { url: terminalSafe(m.usage.url, 600) } : {}),
          } } : {}),
        });
      } catch (error) {
        if (error instanceof BrandPageReadError) throw usageError(`--${from}: ${error.message}. Nothing was rendered.`, 'INPUT_UNREADABLE');
        throw error;
      }
    }
    const base = Array.isArray(values[input.id]) ? values[input.id] as unknown[] : [];
    values[input.id] = [...base, ...rows];
  }
  return out;
}

export interface MemberLogosReport {
  inputId: string;
  added: number;
  surface: 'light' | 'dark';
  members: Array<{ id: string; label: string; mark: string }>;
}

/**
 * Populate a `dropToAdd` blocks input from the design system's declared `members`
 * record when `--<input>-from=members` is passed (plan 391 M6). Filters by optional
 * `--kind=<kind>` and `--state=<current|planned|retired|all>` (default `current`).
 */
export async function appendMemberLogos(opts: {
  manifest: { id: string; inputs?: readonly DropInputLike[] };
  params: Record<string, string>;
  repeated?: Record<string, string[]>;
  values: Record<string, unknown>;
  tokenDoc: unknown;
  tokenFileDir?: string;
  cwd?: string;
}): Promise<MemberLogosReport[]> {
  const { manifest, params, repeated = {}, values, tokenDoc, tokenFileDir } = opts;
  const cwd = opts.cwd ?? process.cwd();
  const out: MemberLogosReport[] = [];
  for (const input of dropToAddInputs(manifest)) {
    const { from, surface: surfaceFlag } = dropFromFlags(input.id);
    const sources = repeated[from] ?? (params[from] !== undefined ? [params[from]!] : []);
    if (!sources.includes('members')) continue;

    const askedSurface = params[surfaceFlag];
    if (askedSurface !== undefined && askedSurface !== 'light' && askedSurface !== 'dark') {
      throw usageError(`--${surfaceFlag} takes light or dark, not "${askedSurface}".`, 'BAD_FLAG_VALUE');
    }
    const surface = (askedSurface as 'light' | 'dark' | undefined) ?? surfaceOfColour(params.background) ?? 'light';

    const stateFilter = (params.state ?? 'current').trim().toLowerCase();
    const validStates = [...BRAND_MEMBER_STATES, 'all'];
    if (!validStates.includes(stateFilter)) {
      throw usageError(`--state takes ${validStates.join(', ')}, not "${params.state}".`, 'BAD_FLAG_VALUE');
    }
    const kindFilters = typeof params.kind === 'string' && params.kind.trim()
      ? params.kind.split(',').map(k => k.trim().toLowerCase()).filter(Boolean)
      : null;

    const reading = brandMembersOf(tokenDoc);
    if (reading.state === 'unreadable') {
      throw usageError(`--${from}=members: ${reading.problems[0]?.message ?? 'members record is unreadable.'}`, 'INPUT_UNREADABLE');
    }
    if (reading.state === 'absent' || !reading.members.length) {
      throw usageError(`--${from}=members: the active design system declares no members. Nothing was rendered.`, 'INPUT_UNREADABLE');
    }

    const matched = reading.members.filter(member => {
      if (stateFilter !== 'all' && member.state !== stateFilter) return false;
      if (kindFilters && (!member.kind || !kindFilters.includes(member.kind.trim().toLowerCase()))) return false;
      return true;
    });

    const fields = input.fields ?? [];
    const field = input.dropToAdd!.field;
    const rows: Record<string, unknown>[] = [];
    const pickedMembers: Array<{ id: string; label: string; mark: string }> = [];

    for (const member of matched) {
      const mark = memberMarkForGround(member, surface) ?? memberMarkForGround(member, surface === 'light' ? 'dark' : 'light');
      if (!mark) continue;
      const row = newRow(fields);
      const localAbs = !SCHEME.test(mark) ? await existingFile([tokenFileDir, cwd], mark) : null;
      if (localAbs) {
        const mime = await pictureFileMime(localAbs);
        if (mime === 'application/octet-stream') {
          throw usageError(`--${from}=members: "${mark}" for member "${member.id}" is not a recognised picture.`, 'BAD_FLAG_VALUE');
        }
        const bytes = new Uint8Array(await readFile(localAbs));
        row[field] = await bakedImageRef(basename(localAbs), bytes, mime);
      } else {
        row[field] = mark;
      }
      if (fields.some(f => f.id === 'label')) row.label = member.label;
      rows.push(row);
      pickedMembers.push({ id: member.id, label: member.label, mark });
    }

    if (!rows.length) {
      const filterDesc = [
        kindFilters ? `kind=${kindFilters.join(',')}` : '',
        `state=${stateFilter}`,
      ].filter(Boolean).join(', ');
      throw usageError(`--${from}=members: no members with marks matched (${filterDesc}). Nothing was rendered.`, 'INPUT_UNREADABLE');
    }

    const base = Array.isArray(values[input.id]) ? values[input.id] as unknown[] : [];
    values[input.id] = [...base, ...rows];
    out.push({ inputId: input.id, added: rows.length, surface, members: pickedMembers });
  }
  return out;
}

/** The first of `dirs` holding `rel` as a file, as an absolute path, or null. */
async function existingFile(dirs: ReadonlyArray<string | undefined>, rel: string): Promise<string | null> {
  for (const dir of dirs) {
    if (!dir) continue;
    const abs = resolve(dir, rel);
    try { if ((await stat(abs)).isFile()) return abs; } catch { /* try the next folder */ }
  }
  return null;
}

/** A URL or a scheme-qualified id (`https:`, `data:`, `lolly:`) is never a local path.
 *  Two letters at least, so a Windows drive (`C:`) still reads as a path. */
const SCHEME = /^[a-z][a-z0-9+.-]+:/i;

/** The `file:` URL an asset value points at (as a string, its id, its url or its
 *  original's url), which the Node bridge reads straight from disk; null otherwise. */
export function fileUrlIn(v: unknown): string | null {
  const ref = v && typeof v === 'object' ? v as { id?: unknown; url?: unknown; original?: { url?: unknown } } : null;
  for (const s of ref ? [ref.id, ref.url, ref.original?.url] : [v]) {
    if (typeof s === 'string' && /^\s*file:/i.test(s)) return s.trim();
  }
  return null;
}

/** A local file that a set of input values points at. */
export interface LinkLocalFile { inputId: string; fieldId: string | null; value: string }

/**
 * The first file on this computer that input values point at, for values that
 * came inside a link: a `file:` URL in an asset input or a blocks row's asset
 * field, an existing file such an asset gives by path (`~/` is the home folder,
 * anything else relative to `cwd`), or a file input with a path. Null when the
 * values point at no local file. The TUI refuses a pasted link that does this, as
 * `bakeLocalBlockAssets` and the CLI's input reads refuse one.
 */
export async function linkLocalFile(
  manifest: { inputs?: readonly DropInputLike[] },
  values: Record<string, unknown>,
  opts: { cwd?: string } = {},
): Promise<LinkLocalFile | null> {
  const cwd = opts.cwd ?? process.cwd();
  const local = async (v: unknown): Promise<string | null> => {
    const fileUrl = fileUrlIn(v);
    if (fileUrl) return fileUrl;
    let id: string | null = null;
    if (typeof v === 'string') id = v.trim();
    else if (v && typeof v === 'object') {
      const ref = v as { id?: unknown; source?: unknown; meta?: { baked?: unknown } };
      if (typeof ref.id === 'string' && ref.source !== 'remote' && !ref.meta?.baked) id = ref.id.trim();
    }
    if (!id || SCHEME.test(id)) return null;
    const path = id === '~' || id.startsWith('~/') ? join(homedir(), id.slice(1)) : id;
    return (await existingFile([cwd], path)) ? id : null;
  };
  for (const input of manifest.inputs ?? []) {
    const v = values[input.id];
    if (v == null) continue;
    if (input.type === 'file') {
      for (const ref of Array.isArray(v) ? v : [v]) {
        const path = ref && typeof ref === 'object' ? (ref as { path?: unknown }).path : null;
        if (typeof path === 'string' && path) return { inputId: input.id, fieldId: null, value: path };
      }
    } else if (input.type === 'asset') {
      const hit = await local(v);
      if (hit) return { inputId: input.id, fieldId: null, value: hit };
    } else if (input.type === 'blocks' && Array.isArray(v)) {
      const assetFields = (input.fields ?? []).filter((f) => f.type === 'asset');
      for (const row of v) {
        if (!row || typeof row !== 'object') continue;
        for (const f of assetFields) {
          const hit = await local((row as Record<string, unknown>)[f.id]);
          if (hit) return { inputId: input.id, fieldId: f.id, value: hit };
        }
      }
    }
  }
  return null;
}

/** The refusal for a file on this computer that a link chose. */
export function linkLocalFileRefusal(inputId: string, fieldId: string | null, value: string): Error {
  return refused(
    `${inputId}: the link sets ${fieldId ? `a ${fieldId} of ` : ''}"${value}", a file on this computer. A link cannot choose files for the CLI to read, so nothing was rendered. ` +
    `To use that picture, add it yourself: --${dropFlags(inputId).one}=<path>, or a path in --${inputId}= typed on the command line.`,
    'LINK_LOCAL_PATH',
  );
}

/**
 * Read a path written into a row's asset field from disk, for every blocks input.
 * A string or an unresolved `{ id }` ref whose id is an existing file becomes a
 * baked ref; anything else (a catalog id, a URL, a baked ref) is left for the
 * runtime to resolve. A relative path is looked up from the working directory,
 * then from the folder of the data file the rows came from (`dataDirs`, keyed by
 * input id), so a CSV can name the pictures in its own folder. Returns how many
 * fields were read.
 *
 * Refuses, before reading the whole file, a file whose leading bytes are not a
 * picture (exit 2), and any existing file in an input whose rows came inside a
 * link (`fromLink`, exit 4): the rows of a pasted link were written by whoever
 * made the link, not by the person running the command.
 */
export async function bakeLocalBlockAssets(
  manifest: { inputs?: readonly DropInputLike[] },
  values: Record<string, unknown>,
  opts: { cwd?: string; dataDirs?: Record<string, string>; fromLink?: (inputId: string) => boolean } = {},
): Promise<number> {
  const cwd = opts.cwd ?? process.cwd();
  let read = 0;
  for (const input of manifest.inputs ?? []) {
    if (input.type !== 'blocks') continue;
    const rows = values[input.id];
    if (!Array.isArray(rows)) continue;
    const assetFields = (input.fields ?? []).filter((f) => f.type === 'asset');
    if (!assetFields.length) continue;
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      for (const f of assetFields) {
        const v = r[f.id];
        const fileUrl = fileUrlIn(v);
        if (fileUrl && opts.fromLink?.(input.id)) throw linkLocalFileRefusal(input.id, f.id, fileUrl);
        let id: string | null = null;
        if (typeof v === 'string') id = v.trim();
        else if (v && typeof v === 'object') {
          const ref = v as { id?: unknown; source?: unknown; meta?: { baked?: unknown } };
          if (typeof ref.id === 'string' && ref.source !== 'remote' && !ref.meta?.baked) id = ref.id;
        }
        if (!id || SCHEME.test(id)) continue;
        const abs = await existingFile([cwd, opts.dataDirs?.[input.id]], id);
        if (!abs) continue;
        if (opts.fromLink?.(input.id)) throw linkLocalFileRefusal(input.id, f.id, id);
        const mime = await pictureFileMime(abs);
        if (mime === 'application/octet-stream') {
          throw usageError(`${input.id}: "${id}" is a file on this computer but not a picture this shell recognises, so it was not read. Nothing was rendered.`, 'BAD_FLAG_VALUE');
        }
        const bytes = new Uint8Array(await readFile(abs));
        r[f.id] = await bakedImageRef(basename(abs), bytes, mime);
        read++;
      }
    }
  }
  return read;
}
