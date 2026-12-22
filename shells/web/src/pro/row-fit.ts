// SPDX-License-Identifier: MPL-2.0
/**
 * Pro / Batch mode - does a translation still fit (plan 439)?
 *
 * The translated row and the same row in its source wording are laid out as an export lays
 * them out, and their texts are compared. The check finds text that is cut off or leaves its
 * box or the page, unless the source wording does the same, and text the design had to make
 * much smaller. Text that covers something else is not found.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { isUnit } from '@lolly/engine';
import { inspectRow } from './render-export.ts';
import { rowPage } from './design-fields.ts';
import { rowTranslation, sourceVersion, TRANSLATION_KEY, type TranslatableRow } from './translate-rows.ts';

type FitRow = TranslatableRow & { outWidth?: number; outHeight?: number; unit?: string; artifactDigest?: string };
export interface LaidOutText { path: string; text: string; cut: boolean; height: number }
export interface FitProblem { kind: 'cut' | 'small' | 'unknown'; text: string }

/** A text drawn at less than this share of its source size is reported. */
const SMALL = 0.6;

/** Rounding in line boxes stays under this many pixels. */
const SLACK = 1.5;
const CLIPS = /hidden|clip|auto|scroll/;

/** Each text of a canvas: its line height on the page, and whether its glyph boxes leave the page or a box that holds them. */
export function laidOutTexts(canvas: HTMLElement): LaidOutText[] {
  const found = new Map<Element, LaidOutText>();
  const view = canvas.ownerDocument.defaultView!;
  const walker = canvas.ownerDocument.createTreeWalker(canvas, 4 /* text */);
  const range = canvas.ownerDocument.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node.parentElement;
    if (!element || !node.nodeValue?.trim() || found.get(element)?.cut) continue;
    // The offscreen stage around the canvas is hidden from assistive technology itself.
    const unread = element.closest('style, script, template, title, desc, defs, [data-export-hide], [aria-hidden="true"]');
    if (unread && canvas.contains(unread)) continue;
    const style = view.getComputedStyle(element);
    if (style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
    if (!rects.length) continue;
    // A line box is taller than its letters, so a tight line height is not a cut.
    const height = Math.max(...rects.map(rect => rect.height));
    const inset = height * 0.2;
    let cut = false;
    for (let box: Element | null = element; box; box = box.parentElement) {
      const boxStyle = view.getComputedStyle(box);
      const page = box === canvas || box.hasAttribute('data-pdf-page');
      const x = page || box.classList.contains('lolly-box') || CLIPS.test(boxStyle.overflowX);
      const y = page || box.classList.contains('lolly-box') || CLIPS.test(boxStyle.overflowY);
      if ((x || y) && boxStyle.display !== 'inline') {
        const edge = box.getBoundingClientRect();
        if (edge.width > 0 && edge.height > 0 && rects.some(rect =>
          (x && (rect.left < edge.left - SLACK || rect.right > edge.right + SLACK))
          || (y && (rect.top + inset < edge.top - SLACK || rect.bottom - inset > edge.bottom + SLACK)))) {
          cut = true;
          break;
        }
      }
      if (box === canvas) break;
    }
    if (cut || !found.has(element)) found.set(element, { path: pathOf(element, canvas), text: node.nodeValue.trim().replace(/\s+/g, ' ').slice(0, 60), cut, height });
  }
  return [...found.values()];
}

function pathOf(element: Element, root: Element): string {
  const parts: number[] = [];
  for (let at: Element | null = element; at && at !== root; at = at.parentElement) parts.unshift(at.parentElement ? [...at.parentElement.children].indexOf(at) : 0);
  return parts.join('.');
}

interface RunSize { unit: string }
/** What the translated layout does that the source layout does not. */
export function fitProblems(translated: readonly LaidOutText[], source: readonly LaidOutText[]): FitProblem[] {
  const before = new Map(source.map(text => [text.path, text]));
  return translated.flatMap((text): FitProblem[] => {
    const was = before.get(text.path);
    if (text.cut) return was?.cut ? [] : [{ kind: 'cut', text: text.text }];
    return was && text.height < was.height * SMALL ? [{ kind: 'small', text: text.text }] : [];
  });
}

const measured = new WeakMap<object, { key: string; problems: FitProblem[] }>();

function layoutKey(row: FitRow, run: RunSize): string {
  const { [TRANSLATION_KEY]: _record, ...values } = row.values;
  return JSON.stringify([row.toolId, row.artifactDigest, row.outWidth, row.outHeight, row.unit ?? run.unit, values]);
}

/** The fit problems of a translated row, or undefined while the row has not been measured. */
export function rowFit(row: FitRow, run: RunSize): FitProblem[] | undefined {
  const hit = measured.get(row);
  return hit && hit.key === layoutKey(row, run) ? hit.problems : undefined;
}

/** Measures every translated row that has no current result. Resolves true when it measured any. */
export async function measureRowFits(
  rows: readonly FitRow[], host: HostV1, run: RunSize, opts: { signal: AbortSignal; onProgress?: (done: number, total: number) => void },
): Promise<boolean> {
  const waiting = rows.filter(row => row.toolId && row.manifest && rowTranslation(row) && !rowFit(row, run));
  const sources = new Map<string, Promise<LaidOutText[]>>();
  const look = (row: FitRow): Promise<LaidOutText[]> => {
    const unit = row.unit ?? run.unit;
    return inspectRow(row as Parameters<typeof inspectRow>[0], host, {
      width: row.outWidth, height: row.outHeight, unit: isUnit(unit) ? unit : 'px', page: rowPage(row), signal: opts.signal,
    }, laidOutTexts);
  };
  let done = 0;
  for (const row of waiting) {
    opts.signal.throwIfAborted();
    opts.onProgress?.(++done, waiting.length);
    const key = layoutKey(row, run);
    try {
      const texts = await look(row);
      const source = sourceVersion(row);
      const sourceKey = layoutKey(source, run);
      let pending = sources.get(sourceKey);
      if (!pending) { pending = look(source); sources.set(sourceKey, pending); }
      measured.set(row, { key, problems: fitProblems(texts, await pending) });
    } catch (error) {
      opts.signal.throwIfAborted();
      // Kept as an answer, so the panel does not try the same row again and again.
      measured.set(row, { key, problems: [{ kind: 'unknown', text: '' }] });
      host.log?.('warn', `batch: the fit of a translated row could not be measured: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return done > 0;
}
