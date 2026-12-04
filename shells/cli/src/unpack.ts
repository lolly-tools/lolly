// SPDX-License-Identifier: MPL-2.0
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, readdir, realpath, rename, rm } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { JSDOM } from 'jsdom';
import { PDFDocument } from 'pdf-lib';
import { joinPageText, type PageText } from '../../../engine/src/pdf-text.ts';
import { UNPACK_REPORT_FORMAT, type UnpackMarkV1, type UnpackReportV1 } from '@lolly-tools/core/unpack-report-v1';
import { NODE_PDF_IMAGE_CODEC, PDF_MAX_VECTORS, type ExtractedVector } from '@lolly-tools/node-shell/pdf-read';
import { makeHandle, scanUnpackVectors, type PdfHandle } from '@lolly-tools/node-shell/pdf-unpack';
import { svgFonts, svgFontFamilies, svgImages, svgTextContent, svgVectors } from '@lolly-tools/node-shell/svg-unpack';
import { isOn, refuseUnknownFlags } from './args.ts';
import { authError, CliError, EXIT, refused, usageError } from './exit-codes.ts';
import { writeOut } from './output.ts';

export const UNPACK_MAX_BYTES = 120 * 1024 * 1024;
export const UNPACK_MAX_PAGES = 400;
export const UNPACK_DEFAULT_MAX_MARKS = 40;
export const UNPACK_MAX_MARKS = PDF_MAX_VECTORS;

const jsonText = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;
const serial = (index: number): string => String(index + 1).padStart(2, '0');
const counted = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Read one-based ranges without expanding an unbounded interval. */
export function unpackPages(value: string | undefined, total: number): number[] {
  if (value === undefined) return Array.from({ length: Math.min(total, UNPACK_MAX_PAGES) }, (_, i) => i);
  if (!/^[1-9]\d*(?:-[1-9]\d*)?(?:,[1-9]\d*(?:-[1-9]\d*)?)*$/.test(value)) {
    throw usageError('--pages needs page ranges such as 4-6,9.', 'UNPACK_PAGES');
  }
  const pages = new Set<number>();
  for (const part of value.split(',')) {
    const [first, last = first] = part.split('-').map(Number) as [number, number?];
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first > last || last > total) {
      throw usageError(`The page range ${part} is outside this document's ${total} pages.`, 'UNPACK_PAGES');
    }
    if (last - first + 1 > UNPACK_MAX_PAGES) throw refused(`Read at most ${UNPACK_MAX_PAGES} pages in one run.`, 'UNPACK_PAGE_LIMIT');
    for (let page = first; page <= last; page++) pages.add(page - 1);
    if (pages.size > UNPACK_MAX_PAGES) throw refused(`Read at most ${UNPACK_MAX_PAGES} pages in one run.`, 'UNPACK_PAGE_LIMIT');
  }
  return [...pages].sort((a, b) => a - b);
}

/** The scanned pages in words, as the marks sentence says them: page 3, pages 1 to 40, pages 4-6,9. */
export function unpackPageWords(pages: readonly number[]): string {
  const text = ranges(pages);
  if (/^\d+$/.test(text)) return `page ${text}`;
  const span = /^(\d+)-(\d+)$/.exec(text);
  return span ? `pages ${span[1]} to ${span[2]}` : `pages ${text}`;
}

const HEX6 = /^#[0-9a-fA-F]{6}$/;

/** What the report says about one listed mark: its kind and what was left out (plan 380). */
function markFacts(vector: ExtractedVector): Pick<UnpackMarkV1, 'kind' | 'score' | 'why' | 'ground' | 'dropped'> {
  if (!vector.markKind) return {};
  return {
    kind: vector.markKind,
    ...(typeof vector.score === 'number' ? { score: vector.score } : {}),
    ...(vector.why ? { why: vector.why } : {}),
    ...(vector.ground && HEX6.test(vector.ground) ? { ground: vector.ground } : {}),
    ...(vector.dropped ? { dropped: { text: vector.dropped.text, background: vector.dropped.background, pictures: vector.dropped.pictures } } : {}),
  };
}

function ranges(pages: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const first = pages[i]! + 1;
    let last = first;
    while (pages[i + 1] === last) { i++; last++; }
    parts.push(first === last ? String(first) : `${first}-${last}`);
  }
  return parts.join(',');
}

/** Generated paths must stay inside the chosen output directory. */
export function unpackOutputPath(root: string, file: string): string {
  if (isAbsolute(file) || file.includes('\\') || file.split('/').some(part => part === '..' || part === '.' || part === '')) {
    throw refused('A file path would leave the output folder.', 'UNPACK_PATH');
  }
  const target = resolve(root, file);
  const rel = relative(resolve(root), target);
  if (!rel || rel.startsWith(`..${sep}`) || isAbsolute(rel)) throw refused('A file path would leave the output folder.', 'UNPACK_PATH');
  return target;
}

async function statOrNull(path: string) {
  try { return await lstat(path); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error; }
}

async function checkOutput(root: string, force: boolean): Promise<void> {
  const info = await statOrNull(root);
  if (info && (!info.isDirectory() || info.isSymbolicLink())) throw refused('The output folder must be a directory, not a link or a file.', 'UNPACK_PATH');
  if (info && !force && (await readdir(root)).length) {
    throw refused('The output folder is not empty. Choose another folder or use --force.', 'UNPACK_EXISTS');
  }
}

interface OutputFile { file: string; bytes: string | Uint8Array }

async function writeFiles(root: string, files: OutputFile[], force: boolean): Promise<void> {
  await checkOutput(root, force);
  await mkdir(root, { recursive: true });
  const canonical = await realpath(root);
  // Check every destination before writing the first file, including under --force.
  for (const name of ['marks', 'images', ...files.map(file => file.file)]) {
    const target = unpackOutputPath(root, name);
    const info = await statOrNull(target);
    if (info?.isSymbolicLink()) throw refused('A file path would leave the output folder through a link.', 'UNPACK_PATH');
    const parent = await statOrNull(dirname(target));
    if (parent && (await realpath(dirname(target))) !== canonical && !(await realpath(dirname(target))).startsWith(canonical + sep)) {
      throw refused('A file path would leave the output folder.', 'UNPACK_PATH');
    }
    if (info && (name === 'marks' || name === 'images' ? !info.isDirectory() : !info.isFile())) {
      throw refused('An output path has the wrong file type.', 'UNPACK_PATH');
    }
  }
  for (const name of ['marks', 'images']) await mkdir(join(root, name), { recursive: true });
  for (const file of files) {
    const target = unpackOutputPath(root, file.file);
    // A fresh sibling and rename replace a hard link without changing its other file.
    const temp = `${target}.unpack-${process.pid}`;
    const handle = await open(temp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600);
    try {
      await handle.writeFile(file.bytes);
      await handle.close();
      await rename(temp, target);
    } finally {
      await handle.close();
      await rm(temp, { force: true });
    }
  }
}

async function sourceFile(file: string): Promise<Buffer> {
  const handle = await open(file, 'r').catch(() => { throw usageError(`The source file ${file} could not be opened.`, 'UNPACK_INPUT'); });
  try {
    const info = await handle.stat();
    if (!info.isFile()) throw usageError('The source must be a regular file.', 'UNPACK_INPUT');
    if (info.size > UNPACK_MAX_BYTES) throw refused('The file is larger than the 120 MiB Unpack limit.', 'UNPACK_BYTE_LIMIT');
    const bytes = Buffer.alloc(info.size + 1);
    let count = 0;
    while (count < bytes.length) {
      const read = await handle.read(bytes, count, bytes.length - count, null);
      if (!read.bytesRead) break;
      count += read.bytesRead;
    }
    if (count > info.size) throw refused('The file changed while Unpack was reading.', 'UNPACK_INPUT_CHANGED');
    return bytes.subarray(0, count);
  } finally { await handle.close(); }
}

function imageExtension(mime: string): string {
  return ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'image/svg+xml': 'svg' } as Record<string, string>)[mime] ?? 'bin';
}

export async function unpackCli(positionals: string[], flags: Record<string, string>, json: boolean): Promise<void> {
  refuseUnknownFlags('unpack', flags, ['out-dir', 'pages', 'max-marks', 'force']);
  if (positionals.length !== 1 || !flags['out-dir']) throw usageError('Use lolly unpack <file> --out-dir=<dir>.', 'BAD_USAGE');
  const maxText = flags['max-marks'] ?? String(UNPACK_DEFAULT_MAX_MARKS);
  const max = Number(maxText);
  if (!/^[1-9]\d*$/.test(maxText) || !Number.isSafeInteger(max) || max > UNPACK_MAX_MARKS) {
    throw usageError(`--max-marks needs a whole number from 1 to ${UNPACK_MAX_MARKS}.`, 'UNPACK_MARK_LIMIT');
  }
  const file = positionals[0]!;
  const kind = extname(file).slice(1).toLowerCase();
  if (kind !== 'pdf' && kind !== 'ai' && kind !== 'svg') {
    throw usageError('This file kind is not read by Unpack. Unpack reads PDF, Illustrator files saved with PDF content (.ai), and SVG.', 'UNPACK_KIND');
  }
  const root = resolve(flags['out-dir']);
  const force = isOn(flags.force);
  await checkOutput(root, force);
  const bytes = await sourceFile(file);
  let handle: PdfHandle;
  let pdf: PDFDocument | undefined;
  let title: string | undefined;
  let close: (() => void) | undefined;
  if (kind === 'svg') {
    let dom: JSDOM;
    try { dom = new JSDOM(bytes.toString('utf8'), { contentType: 'image/svg+xml' } as ConstructorParameters<typeof JSDOM>[1]); }
    catch { throw new CliError('This file could not be read as SVG.', EXIT.FAILED, 'UNPACK_READ'); }
    close = () => dom.window.close();
    const doc = dom.window.document;
    if (doc.documentElement.localName !== 'svg' || doc.documentElement.namespaceURI !== 'http://www.w3.org/2000/svg') {
      close();
      throw new CliError('This file could not be read as SVG.', EXIT.FAILED, 'UNPACK_READ');
    }
    title = doc.querySelector('svg > title')?.textContent ?? undefined;
    handle = {
      pageCount: 1,
      async pageToSvg() { return { svg: bytes.toString('utf8'), width: 1, height: 1, elementCount: 0 }; },
      pageToText: () => svgTextContent(doc),
      listVectors: async () => svgVectors(doc),
      listFonts: () => svgFonts(doc),
      listFontFamilies: () => svgFontFamilies(doc),
      listImages: async () => svgImages(doc),
    };
  } else {
    if (kind === 'ai' && !bytes.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
      throw usageError('This Illustrator file has no PDF content. Save a PDF-compatible .ai file, PDF, or SVG in the app that made the file.', 'UNPACK_KIND');
    }
    // A damaged file can load and then fail at its first read, so the first reads are
    // inside the same guard: a person gets one plain sentence, never a program error.
    const damaged = (): CliError => new CliError('This file could not be read as PDF. The file may be damaged or incomplete.', EXIT.FAILED, 'UNPACK_READ');
    let encrypted = false;
    let opened: PdfHandle | undefined;
    try {
      pdf = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
      encrypted = pdf.isEncrypted;
      if (!encrypted) {
        title = pdf.getTitle();
        opened = makeHandle(pdf, NODE_PDF_IMAGE_CODEC);
        void opened.pageCount;
      }
    } catch { throw damaged(); }
    if (encrypted) throw authError('This PDF is encrypted. Unpack needs a copy that opens without encryption.', 'UNPACK_PASSWORD');
    if (!opened) throw damaged();
    handle = opened;
  }
  try {
    if (handle.pageCount < 1) throw new CliError('This document has no pages to read.', EXIT.FAILED, 'UNPACK_READ');
    const pages = unpackPages(flags.pages, handle.pageCount);
    const report: UnpackReportV1 = {
      format: UNPACK_REPORT_FORMAT,
      source: { name: basename(file), sha256: createHash('sha256').update(bytes).digest('hex'), kind, pages: handle.pageCount, ...(title ? { title } : {}) },
      scanned: { pages: ranges(pages), moreMarksFrom: null }, marks: [], fonts: [], notices: [],
    };
    const files: OutputFile[] = [];
    const text: PageText[] = [];
    for (const page of pages) {
      try {
        const reading = handle.pageToText!(page, message => report.notices.push({ code: 'text-read', message }));
        if (reading.undecodable) {
          report.notices.push({
            code: 'text-undecodable',
            pages: page + 1,
            message: `Text on page ${page + 1} uses a font encoding that could not be decoded.`,
          });
        }
        // Keep the app's Markdown form and the original page number for a scan.
        text.push(reading.scanned ? { ...reading, scanned: false, markdown: `> _Page ${page + 1} is a scanned image - no text layer to extract._` } : reading);
      } catch { report.notices.push({ code: 'text-unread', message: `Text on page ${page + 1} could not be read.` }); }
    }
    if (flags.pages === undefined && handle.pageCount > UNPACK_MAX_PAGES) {
      report.notices.push({ code: 'page-limit', message: `Only the first ${UNPACK_MAX_PAGES} of ${handle.pageCount} pages were read. Use --pages to read later pages.` });
    }
    let vectors: ExtractedVector[] = [];
    try {
      if (pdf) {
        const scan = await scanUnpackVectors(pdf, handle, pages, max);
        vectors = scan.vectors;
        report.scanned.moreMarksFrom = scan.moreMarksFrom;
        // A page whose marks could not be read is said, never passed over in silence.
        for (const page of scan.unreadPages) report.notices.push({ code: 'marks-unread', pages: page, message: `The marks on page ${page} could not be read.` });
      } else {
        const all = await handle.listVectors!();
        vectors = all.slice(0, max);
        report.scanned.moreMarksFrom = all[max] ? 1 : null;
      }
    } catch { report.notices.push({ code: 'marks-unread', message: 'The marks could not be read.' }); }
    for (const [i, vector] of vectors.entries()) {
      const name = `marks/mark-${serial(i)}.svg`;
      // Only a colour the report can state exactly; a stroke-only shape has no fill. A fill
      // converted from print ink keeps the values the document gave (plan 380).
      const fills = vector.fills.flatMap((hex, k) => {
        if (!HEX6.test(hex)) return [];
        const source = vector.fillSources?.[k];
        return [{ hex, ...(source ? { source: { space: source.space, values: source.values, ...(source.spot ? { spot: source.spot } : {}) } } : {}) }];
      });
      report.marks.push({ file: name, page: vector.page + 1, fills, ...markFacts(vector) });
      files.push({ file: name, bytes: vector.svg });
      if (vector.pictures) {
        report.notices.push({ code: 'mark-picture', pages: vector.page + 1, message: `${name} keeps ${counted(vector.pictures, 'picture')} from inside the mark's box.` });
      }
      if (vector.notes?.length) {
        for (const [nIdx, message] of vector.notes.entries()) {
          report.notices.push({
            code: vector.noteCodes?.[nIdx] ?? 'mark-note',
            pages: vector.page + 1,
            message: `${name}: ${message}`,
          });
        }
      }
    }
    // The colour table the pages print (plan 380). Written only when one was found.
    try {
      const swatches = handle.listSwatches?.({ pages }) ?? [];
      if (swatches.length) report.swatches = swatches;
    } catch { report.notices.push({ code: 'swatches-unread', message: 'The colour table could not be read.' }); }
    try {
      const families = handle.listFontFamilies?.({ pages }) ?? handle.listFonts?.() ?? [];
      report.fonts = families.filter(font => font.bytes.length > 0).map(({ bytes: _bytes, ...facts }) => facts);
    } catch { report.notices.push({ code: 'fonts-unread', message: 'The embedded font facts could not be read.' }); }
    let pictures = 0;
    try {
      const images = await handle.listImages!({ pages });
      for (const [i, image] of images.images.entries()) {
        files.push({ file: `images/image-${serial(i)}.${imageExtension(image.mime)}`, bytes: image.bytes });
        pictures++;
      }
      if (images.skipped) report.notices.push({ code: 'images-skipped', message: `${counted(images.skipped, 'picture')} ${images.skipped === 1 ? 'was' : 'were'} linked or could not be decoded.` });
    } catch { report.notices.push({ code: 'images-unread', message: 'The embedded pictures could not be read.' }); }
    files.push({ file: 'text.md', bytes: joinPageText(text) }, { file: 'fonts.json', bytes: jsonText(report.fonts) }, { file: 'report.json', bytes: jsonText(report) });
    await writeFiles(root, files, force);
    const summary = `Read ${counted(pages.length, 'page')}. Wrote ${counted(report.marks.length, 'mark')}, ${counted(pictures, 'picture')} and facts for ${counted(report.fonts.length, 'embedded font')}. The files are in ${root}.\n`;
    // One sentence for the kinds, when the reader judged them: only a logo is a logo.
    const judged = report.marks.every(mark => mark.kind);
    const logos = report.marks.filter(mark => mark.kind === 'logo').length;
    const kinds = pdf && judged
      ? `Logos ${logos}, drawings ${report.marks.length - logos}, from ${unpackPageWords(pages)} of ${handle.pageCount}.\n`
      : '';
    const table = report.swatches ? `Found ${counted(report.swatches.length, 'colour')} in the colour table.\n` : '';
    const sentences = summary + kinds + table + report.notices.map(notice => notice.message ? `${notice.message}\n` : '').join('')
      + (report.scanned.moreMarksFrom === null ? '' : `More marks start on page ${report.scanned.moreMarksFrom}. Use --pages to read from that page; marks on that page may repeat.\n`);
    if (json) { process.stderr.write(sentences); await writeOut(jsonText(report)); }
    else await writeOut(sentences);
  } finally { close?.(); }
}
