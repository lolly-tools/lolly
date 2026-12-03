// SPDX-License-Identifier: MPL-2.0
/**
 * A proof sheet (plan 377): every size a check staged a template at, drawn at its own
 * size on one artboard, with the size and what was found beside the drawing, so a
 * person reads one sheet where an agent reads one report.
 *
 * Each staging is one entry, in the order given. Its pages (a `$flow` gives several) sit
 * side by side, each page drawn as a box with its layers, at layout size: nothing is
 * scaled, so the sizes compare as they are. Beside them go the size and each finding, in
 * the design system's own text styles. A staging that stopped before a layout (a size
 * the template does not serve, a layout that did not settle, a flow with no room) is
 * drawn as an empty outline of its size. Entries run down a column and start a new
 * column before the sheet passes a height a PDF page holds.
 *
 * The result is an authoring document (`$in` and `$style` on its text): lower it with
 * the brief the check used, then export it as any Design document.
 *
 * Pure: rows in, rows out.
 */
import { designFrames } from './design-page-svg.ts';

type Row = Record<string, unknown>;

export interface DesignProofFindingV1 { severity: string; code: string; message: string; layerId?: string }

export interface DesignProofEntryV1 {
  /** The size as the report gives it: a size id, or `<width>x<height>`. */
  label: string;
  /** What a person reads beside the drawing, such as `Door card, 148 x 210 mm`. */
  title: string;
  /** The staged document; null when staging stopped before a layout. */
  values: Record<string, unknown> | null;
  /** The asked size in layout px, drawn as an outline when there is nothing staged. */
  width: number;
  height: number;
  findings: readonly DesignProofFindingV1[];
}

const MARGIN = 64;
const BETWEEN = 64;
const BESIDE = 40;
const PAGE_GAP = 24;
const TEXT_W = 520;
const TITLE = { size: 22, line: 1.25 };
const LINE = { size: 15, line: 1.35 };
const INK = '#1f2328';
const RULE = '#8c959f';
/** Under the 14,400 point side many PDF readers still keep to, at 0.75 point a px. */
const MAX_COLUMN_H = 18000;
/** Row fields that hold another layer's id. */
const REFERENCES = ['frame', 'group', 'layoutOwner', 'linkOf', 'stackOf'];
/** Fields only a frame reads. */
const FRAME_ONLY = ['order', 'clipChildren', 'stackOf', 'pageId', 'slideTransition', 'state'];

const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** A generous height for text set `size` px in `width` px: an average glyph of 0.6 em. */
function textHeight(text: string, size: number, line: number, width: number): number {
  const perLine = Math.max(1, Math.floor(width / (size * 0.6)));
  const lines = text.split('\n').reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / perLine)), 0);
  return Math.ceil(lines * size * line + size * 0.4);
}

function findingText(finding: DesignProofFindingV1): string {
  return `${finding.severity}  ${finding.code}${finding.layerId ? `, ${finding.layerId}` : ''}: ${finding.message}`;
}

/** The proof sheet for the stagings of one check. */
export function designProofSheet(entries: readonly DesignProofEntryV1[]): { boxes: Row[] } {
  // Measure every entry first, so each column can set its words at one left edge.
  const measured = entries.map(entry => {
    const frames = entry.values ? designFrames(entry.values) : [];
    const drawingW = frames.length
      ? frames.reduce((sum, frame) => sum + num(frame.rows[0]!.w), 0) + PAGE_GAP * (frames.length - 1)
      : Math.max(1, entry.width);
    const drawingH = frames.length ? Math.max(...frames.map(frame => num(frame.rows[0]!.h))) : Math.max(1, entry.height);
    const lines = entry.findings.length ? entry.findings.map(findingText) : ['No findings.'];
    const titleH = textHeight(entry.title, TITLE.size, TITLE.line, TEXT_W);
    const lineHs = lines.map(line => textHeight(line, LINE.size, LINE.line, TEXT_W));
    const textH = titleH + 12 + lineHs.reduce((sum, h) => sum + h + 8, 0);
    return { entry, frames, drawingW, drawingH, lines, titleH, lineHs, height: Math.max(drawingH, textH) };
  });
  const columns: Array<typeof measured> = [[]];
  let filled = MARGIN;
  for (const item of measured) {
    if (columns.at(-1)!.length && filled + item.height > MAX_COLUMN_H) { columns.push([]); filled = MARGIN; }
    columns.at(-1)!.push(item);
    filled += item.height + BETWEEN;
  }
  const placed: Row[] = [];
  let column = MARGIN, sheetW = 2 * MARGIN, sheetH = 2 * MARGIN, index = 0;
  for (const items of columns) {
    const drawingsW = Math.max(0, ...items.map(item => item.drawingW));
    const textX = column + drawingsW + BESIDE;
    let top = MARGIN;
    for (const { entry, frames, drawingW, drawingH, lines, titleH, lineHs, height } of items) {
      const prefix = `p${++index}-`;
      if (frames.length) {
        let left = column;
        const ids = new Set(frames.flatMap(frame => frame.rows.map(row => String(row.id ?? ''))));
        for (const frame of frames) {
          const [board, ...members] = frame.rows;
          const dx = left - num(board!.x), dy = top - num(board!.y);
          for (const row of [board!, ...members]) {
            const next: Row = { ...row, id: `${prefix}${String(row.id ?? '')}`, frame: 'proof', x: num(row.x) + dx, y: num(row.y) + dy };
            for (const key of REFERENCES) if (key !== 'frame' && typeof row[key] === 'string' && ids.has(row[key] as string)) next[key] = `${prefix}${row[key] as string}`;
            if (row === board) {
              next.kind = 'box';
              for (const key of FRAME_ONLY) delete next[key];
            }
            placed.push(next);
          }
          // The page's edge, drawn over its layers so a page as pale as the sheet still shows its size.
          placed.push(outline(`${prefix}${String(board!.id ?? '')}-edge`, left, top, num(board!.w), num(board!.h)));
          left += num(board!.w) + PAGE_GAP;
        }
      } else {
        placed.push(outline(`${prefix}size`, column, top, drawingW, drawingH));
      }
      placed.push({ id: `${prefix}title`, kind: 'text', $in: 'proof', $style: 'subtitle', x: textX, y: top, w: TEXT_W, h: titleH, fontSize: TITLE.size, lineHeight: TITLE.line, fg: INK, text: entry.title });
      let lineY = top + titleH + 12;
      lines.forEach((text, n) => {
        placed.push({ id: `${prefix}finding${n + 1}`, kind: 'text', $in: 'proof', $style: 'body', x: textX, y: lineY, w: TEXT_W, h: lineHs[n]!, fontSize: LINE.size, lineHeight: LINE.line, fg: INK, text });
        lineY += lineHs[n]! + 8;
      });
      top += height + BETWEEN;
    }
    sheetW = Math.max(sheetW, textX + TEXT_W + MARGIN);
    sheetH = Math.max(sheetH, top - BETWEEN + MARGIN);
    column = textX + TEXT_W + BETWEEN;
  }
  const sheet: Row = { id: 'proof', $artboard: true, name: 'Proof', x: 0, y: 0, w: Math.ceil(sheetW), h: Math.ceil(sheetH), bg: '#ffffff' };
  return { boxes: [sheet, ...placed] };
}

function outline(id: string, x: number, y: number, w: number, h: number): Row {
  return { id, kind: 'box', frame: 'proof', x, y, w: Math.max(1, w), h: Math.max(1, h), rot: 0, shape: 'rect', bg: 'transparent', stroke: RULE, strokeW: 1 };
}
