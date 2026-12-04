// SPDX-License-Identifier: MPL-2.0
/**
 * Pure PDF structure-tree planning (plan 383 M8).
 *
 * Turns a `PdfStructureV1` into per-page marked-content ids (MCIDs) and
 * structure elements that both PDF writers (`design-draw-pdf.ts` and
 * `export-pdf-doc.ts`) emit as `/StructTreeRoot`, `/MarkInfo`, `/Lang`,
 * `/ViewerPreferences`, `/ParentTree`, and `BDC`/`BMC`/`EMC` operators.
 *
 * First level from what a Design layer already holds: text layers as `P` in
 * layer order, pictures as `Figure` only when they carry alt text (else
 * `Artifact`), and decorative shapes as `Artifact`. Headings and custom
 * reading order wait for plan 195's fields.
 *
 * Pure: no DOM, no WASM, no I/O.
 */
import type { DesignDrawPage } from './design-draw.ts';

export type PdfStructureTag = 'P' | 'Figure' | 'Artifact';

export interface PdfStructureItem {
  layer: string;
  tag: PdfStructureTag;
  text?: string;
  alt?: string;
}

export interface PdfStructurePage {
  items: readonly PdfStructureItem[];
}

export interface PdfStructureV1 {
  lang?: string;
  title?: string;
  pages: readonly PdfStructurePage[];
}

export interface PdfMarkedItem {
  layer: string;
  tag: 'P' | 'Figure';
  mcid: number;
  pageIndex: number;
  text?: string;
  alt?: string;
}

export interface PdfPageMarkPlan {
  pageIndex: number;
  items: readonly PdfMarkedItem[];
  artifacts: readonly string[];
  byLayer: ReadonlyMap<string, PdfMarkedItem | 'Artifact'>;
}

export interface PdfStructurePlan {
  lang?: string;
  title?: string;
  pages: readonly PdfPageMarkPlan[];
  tagged: boolean;
  untaggedReason?: string;
}

/**
 * Assign sequential per-page MCIDs for every content item in `structure`.
 * Pictures without non-empty alt text are demoted to `Artifact` so the file
 * never emits a `Figure` tag lacking alternate text.
 */
export function planPdfStructure(structure: PdfStructureV1 | null | undefined): PdfStructurePlan {
  if (!structure || !Array.isArray(structure.pages) || structure.pages.length === 0) {
    return { pages: [], tagged: false, untaggedReason: 'no page structure was provided' };
  }
  const lang = typeof structure.lang === 'string' && structure.lang.trim() ? structure.lang.trim() : undefined;
  const title = typeof structure.title === 'string' && structure.title.trim() ? structure.title.trim() : undefined;
  const pages: PdfPageMarkPlan[] = structure.pages.map((page, pageIndex) => {
    const items: PdfMarkedItem[] = [];
    const artifacts: string[] = [];
    const byLayer = new Map<string, PdfMarkedItem | 'Artifact'>();
    let mcid = 0;
    for (const raw of page.items) {
      if (raw.tag === 'Artifact') {
        artifacts.push(raw.layer);
        byLayer.set(raw.layer, 'Artifact');
        continue;
      }
      if (raw.tag === 'Figure') {
        const alt = typeof raw.alt === 'string' ? raw.alt.trim() : '';
        if (!alt) {
          artifacts.push(raw.layer);
          byLayer.set(raw.layer, 'Artifact');
          continue;
        }
        const entry: PdfMarkedItem = { layer: raw.layer, tag: 'Figure', mcid: mcid++, pageIndex, alt };
        items.push(entry);
        byLayer.set(raw.layer, entry);
        continue;
      }
      const entry: PdfMarkedItem = {
        layer: raw.layer,
        tag: 'P',
        mcid: mcid++,
        pageIndex,
        ...(typeof raw.text === 'string' && raw.text.length > 0 ? { text: raw.text } : {}),
      };
      items.push(entry);
      byLayer.set(raw.layer, entry);
    }
    return { pageIndex, items, artifacts, byLayer };
  });
  return {
    ...(lang ? { lang } : {}),
    ...(title ? { title } : {}),
    pages,
    tagged: true,
  };
}

/**
 * Derive a `PdfStructureV1` from compiled Design drawing pages in layer order.
 * Text layers become `P`, pictures with alt text become `Figure`, and all other
 * layers become `Artifact`.
 */
export function buildDesignPdfStructure(
  pages: readonly DesignDrawPage[],
  opts: { lang?: string; title?: string; altByLayer?: ReadonlyMap<string, string> } = {},
): PdfStructureV1 {
  return {
    ...(opts.lang?.trim() ? { lang: opts.lang.trim() } : {}),
    ...(opts.title?.trim() ? { title: opts.title.trim() } : {}),
    pages: pages.map((page) => ({
      items: page.ops.map((op): PdfStructureItem => {
        const lines = op.words?.layout?.lines;
        if (lines && lines.length > 0) {
          const text = lines
            .map((line) => line.runs.map((r) => r.text).join(''))
            .join('\n')
            .trim();
          if (text) return { layer: op.id, tag: 'P', text };
        }
        if (op.picture) {
          const alt = opts.altByLayer?.get(op.id)?.trim();
          if (alt) return { layer: op.id, tag: 'Figure', alt };
          return { layer: op.id, tag: 'Artifact' };
        }
        return { layer: op.id, tag: 'Artifact' };
      }),
    })),
  };
}

/** Opening PDF marked-content operator for a tagged item or decoration. */
export function pdfMarkedContentOpen(tag: PdfStructureTag, mcid?: number): string {
  if (tag === 'Artifact' || mcid === undefined) return '/Artifact BMC\n';
  return `/${tag} << /MCID ${mcid} >> BDC\n`;
}

/** Closing PDF marked-content operator. */
export function pdfMarkedContentClose(): string {
  return 'EMC\n';
}
