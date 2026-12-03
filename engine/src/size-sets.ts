// SPDX-License-Identifier: MPL-2.0
/** Read ordered size sets, and decide what one size draws, without changing the document or its tokens. */
import { INTENT_SURFACES, INTENT_SURFACE_UNITS, type IntentSurfaceUnitV1 } from '@lolly-tools/core/intent-v1';
import type { ResolvedSizeEntryV1, ResolvedSizeSetV1 } from '@lolly-tools/core/size-sets-v1';
import { TOKEN_EXT } from './token-ext.ts';
import { canvasSizeOf } from './units.ts';
import { frameFilterApplies, selectFramePage } from './frame-address.ts';

export interface SizeSetProblem { pointer: string; message: string }
export type SizeSetsReading =
  | { state: 'absent' | 'readable'; sets: ResolvedSizeSetV1[]; problems: [] }
  | { state: 'unreadable'; sets: []; problems: SizeSetProblem[] };

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
const label = (value: unknown): value is string => typeof value === 'string' && !!value.trim();

/** Invalid entries refuse the record, with paths rooted at sizeSets. */
export function sizeSetsReading(value: unknown): SizeSetsReading {
  if (value === undefined) return { state: 'absent', sets: [], problems: [] };
  const problems: SizeSetProblem[] = [];
  const fail = (pointer: string, message: string): void => { problems.push({ pointer, message: `${pointer}: ${message}` }); };
  const keys = (row: Record<string, unknown>, allowed: string[], path: string): void => {
    for (const key of Object.keys(row)) if (!allowed.includes(key)) fail(`${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`, 'Unknown field.');
  };
  if (!Array.isArray(value)) return { state: 'unreadable', sets: [], problems: [{ pointer: '/sizeSets', message: '/sizeSets: Expected a list.' }] };
  const sets: ResolvedSizeSetV1[] = [], seen = new Set<string>();
  value.forEach((raw: unknown, i: number) => {
    const path = `/sizeSets/${i}`;
    if (!record(raw)) { fail(path, 'Expected a size set.'); return; }
    keys(raw, ['id', 'label', 'sizes'], path);
    if (!id(raw.id)) fail(`${path}/id`, 'Expected an id of 1 to 64 lower-case letters, digits or hyphens, starting with a letter or digit.');
    else if (seen.has(raw.id)) fail(`${path}/id`, 'Duplicate size set id.');
    else seen.add(raw.id);
    if (!label(raw.label)) fail(`${path}/label`, 'Expected a nonblank label.');
    if (!Array.isArray(raw.sizes) || !raw.sizes.length) { fail(`${path}/sizes`, 'Expected at least one size.'); return; }
    const sizes: ResolvedSizeEntryV1[] = [], sizeIds = new Set<string>();
    raw.sizes.forEach((entry: unknown, j: number) => {
      const at = `${path}/sizes/${j}`;
      if (!record(entry)) { fail(at, 'Expected a size.'); return; }
      if (!id(entry.id)) { fail(`${at}/id`, 'Expected a size id of 1 to 64 lower-case letters, digits or hyphens, starting with a letter or digit.'); return; }
      if (sizeIds.has(entry.id)) fail(`${at}/id`, 'Duplicate size id.');
      sizeIds.add(entry.id);
      if (Object.keys(entry).length === 1) {
        const surface = INTENT_SURFACES.find(surface => surface.id === entry.id);
        if (!surface) fail(`${at}/id`, `Unknown named surface "${entry.id}".`);
        else sizes.push({ id: surface.id, width: surface.width, height: surface.height, unit: surface.unit });
        return;
      }
      keys(entry, ['id', 'label', 'width', 'height', 'unit', 'dpi'], at);
      if (!label(entry.label)) fail(`${at}/label`, 'Expected a nonblank label.');
      if (!positive(entry.width)) fail(`${at}/width`, 'Expected a positive finite number.');
      if (!positive(entry.height)) fail(`${at}/height`, 'Expected a positive finite number.');
      if (!(INTENT_SURFACE_UNITS as readonly unknown[]).includes(entry.unit)) fail(`${at}/unit`, `Expected ${INTENT_SURFACE_UNITS.join(', ')}.`);
      if (entry.dpi !== undefined && !positive(entry.dpi)) fail(`${at}/dpi`, 'Expected a positive finite number.');
      sizes.push({ id: entry.id, label: entry.label as string, width: entry.width as number, height: entry.height as number, unit: entry.unit as IntentSurfaceUnitV1, ...(entry.dpi !== undefined ? { dpi: entry.dpi as number } : {}) });
    });
    sets.push({ id: raw.id as string, label: raw.label as string, sizes });
  });
  return problems.length ? { state: 'unreadable', sets: [], problems } : { state: 'readable', sets, problems: [] };
}

/** The extension is read only by callers that need size sets. */
export function sizeSetsReadingOf(doc: unknown): SizeSetsReading {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return sizeSetsReading(record(ext) ? ext.sizeSets : undefined);
}

/**
 * The render settings one size gives a run: width, height, unit and dpi, as URL-mode
 * strings. A size that states no dpi draws at 300, the print default. The terminal and
 * the web app's Batch view both draw a size from these, so they ask for the same file.
 */
export function sizeParams(size: ResolvedSizeEntryV1): Record<string, string> {
  return { width: String(size.width), height: String(size.height), unit: size.unit, dpi: String(size.dpi ?? 300) };
}

/** "door-card (148 x 210 mm)": how a refusal writes a size. */
export function sizeDescription(size: ResolvedSizeEntryV1): string {
  return `${size.id} (${size.width} x ${size.height} ${size.unit})`;
}

/** A number as Design's renderer reads one (community/design/hooks.js `num`). */
function rendererNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value));
  return Number.isFinite(n) ? n : 0;
}

/** Whether Design's renderer hides a box (hooks.js `isHiddenBox`). */
function rendererHidden(value: unknown): boolean {
  if (value === true || value === false) return value;
  return /^(true|1|yes|on)$/i.test(String(value ?? ''));
}

/**
 * The frame ids a saved Design session renders as pages, in page order. This is the rule
 * Design's renderer uses (hooks.js frameGroupsFor): every frame that is not hidden, by
 * `order` and then by x. An `s` address is resolved against this list.
 */
export function designFramePages(session: Readonly<Record<string, unknown>>): string[] {
  let boxes: unknown = session.boxes;
  if (typeof boxes === 'string') { try { boxes = JSON.parse(boxes); } catch { boxes = []; } }
  if (!Array.isArray(boxes)) return [];
  const frames: Array<{ id: string; order: number; x: number }> = [];
  for (const box of boxes) {
    if (!box || typeof box !== 'object') continue;
    const row = box as Record<string, unknown>;
    if (String(row.kind) !== 'frame' || rendererHidden(row.hidden)) continue;
    frames.push({ id: String(row.id), order: rendererNumber(row.order), x: rendererNumber(row.x) });
  }
  frames.sort((a, b) => (a.order - b.order) || (a.x - b.x));
  return frames.map((frame) => frame.id);
}

/**
 * Why a size cannot be drawn: the tool keeps its own canvas (`fixed-size`), the Design
 * document has no artboard of that size (`no-artboard`), or the format holds every
 * artboard and cannot draw one (`format`).
 */
export type SizeRefusalKind = 'fixed-size' | 'no-artboard' | 'format';

/** A size a tool or a document cannot draw. The message gives the size and the reason. */
export class SizeRefusal extends Error {
  readonly kind: SizeRefusalKind;
  readonly size: ResolvedSizeEntryV1;
  constructor(kind: SizeRefusalKind, size: ResolvedSizeEntryV1, reason: string) {
    super(`Size ${sizeDescription(size)}: ${reason}`);
    this.name = 'SizeRefusal';
    this.kind = kind;
    this.size = size;
  }
}

/**
 * The page a size draws (plan 377). A tool that follows the canvas size draws any size
 * and keeps the stated page. Lolly Design without a responsive record draws a size only
 * from an authored artboard of exactly that size: the stated page when there is one,
 * otherwise the first artboard of that size, as a 1-based page number. A format that
 * holds the whole document draws no single page (null), and is refused when the document
 * has several artboards. Any other tool is refused. Never changes an artboard's geometry.
 */
export function sizeFrame(
  tool: { id: string; render: { followsCanvasSize?: boolean } },
  values: Readonly<Record<string, unknown>>, size: ResolvedSizeEntryV1, format: string, slide?: string | null,
): string | null {
  if (tool.render.followsCanvasSize) return slide ?? null;
  if (tool.id !== 'design') throw new SizeRefusal('fixed-size', size, `"${tool.id}" does not follow the canvas size.`);
  const canvas = canvasSizeOf(size.width, size.height, size.unit)!;
  let parsed: unknown = values.boxes;
  if (typeof parsed === 'string') { try { parsed = JSON.parse(parsed); } catch { parsed = []; } }
  const boxes = Array.isArray(parsed) ? parsed as Array<Record<string, unknown>> : [];
  const frames = designFramePages(values).flatMap(id => {
    const frame = boxes.find(box => box && String(box.id) === id);
    return frame ? [frame] : [];
  });
  const same = (frame: Record<string, unknown>): boolean => Math.abs(Number(frame.w) - canvas.width) < 0.01 && Math.abs(Number(frame.h) - canvas.height) < 0.01;
  const pick = slide ? selectFramePage(frames.map(frame => typeof frame.id === 'string' ? frame.id : null), slide) : null;
  const index = pick?.kind === 'page' ? pick.index : slide ? -1 : frames.findIndex(same);
  if (index < 0 || !same(frames[index]!)) throw new SizeRefusal('no-artboard', size, 'the document has no artboard of that size.');
  if (!frameFilterApplies(format)) {
    if (frames.length > 1) throw new SizeRefusal('format', size, `"${format}" cannot select one artboard.`);
    return null;
  }
  return String(index + 1);
}
