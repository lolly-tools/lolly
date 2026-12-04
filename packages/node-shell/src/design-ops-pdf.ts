// SPDX-License-Identifier: MPL-2.0
/** Outlined RGB Design pages from authored drawing operations, with the shared PDF finishing pass. */
import { createTextReport, parseDimension, pdfKeywords, toPoints } from '@lolly/engine';
import type { HostV1, IngredientCredential } from '@lolly-tools/core/host-v1';
import { designPagesPdf } from '../../../engine/src/design-page-svg.ts';
import type { PrintGeometry } from '../../../engine/src/print-marks.ts';
import { designOpsNodeHost } from './design-ops-host.ts';
import { finishPdfX, printGeometryForSize, provenanceLabels, encryptPdfStrong, labelsBeyondStandardFont } from './pdf-finishing.ts';
import type { PdfFinishingOpts } from './pdf-finishing.ts';
import { nodeExportRouteChoice } from './export-route.ts';
import { reportWithStandIns } from './text-report-emission.ts';

/** A declared admission failure can use the browser tier; finishing/security errors cannot. */
export const DESIGN_PDF_BROWSER_REQUIRED = 'DESIGN_PDF_BROWSER_REQUIRED';

/** The admitted drawing must not become another renderer's output after a finishing/security failure. */
class PdfFinishingError extends Error {
  constructor(cause: unknown) {
    super(cause instanceof Error ? cause.message : String(cause), { cause });
    this.name = 'PdfFinishingError';
  }
}

export async function designOpsPdfNode(node: Element | null | undefined, opts: PdfFinishingOpts & { text?: string; onTextReport?: import('@lolly-tools/core/host-v1').ExportOpts['onTextReport'] }, host: HostV1,
  ctx: { repoRoot: string }): Promise<{ pdf: Blob; ingredients: IngredientCredential[] } | { reason: string } | null> {
  const doc = opts.sourceDocument;
  if (doc?.toolId !== 'design') return null;
  if (nodeExportRouteChoice() === 'legacy') return { reason: 'the compatibility route is forced (LOLLY_EXPORT_ROUTE=legacy)' };
  // The runtime snapshots authored values before the hook composes stories. Keep that job with its browser owner.
  if (String(doc.values.textDocument ?? '').trim()) return { reason: 'the document composes text stories' };
  if (opts.watermark) return { reason: 'the export carries a watermark' };
  // The 40-bit encryptor is the web shell's (export-pdf-rc4.ts); the browser tier draws such a page from the operations too.
  if (opts.password) return { reason: 'the export carries a standard password' };
  if (opts.convertPaths === false || opts.text === 'live') return { reason: 'the export keeps its words as live text' };
  const pages = node?.matches?.('[data-pdf-page]') ? [node] : Array.from(node?.querySelectorAll?.('[data-pdf-page]') ?? []);
  const ids = pages.map((page) => page.getAttribute('data-frame-id'));
  if (!ids.length || ids.some((id) => !id)) return { reason: 'a page is not a Design frame' };
  const use = await designOpsNodeHost(host, ctx);
  if (!use) return { reason: 'this shell has no text host' };
  const geos: (PrintGeometry | null)[] = [];
  const m = opts.meta;
  const creator = m?.software || 'Lolly';
  const textReport = createTextReport('outline');
  let out: Awaited<ReturnType<typeof designPagesPdf>>;
  try {
    out = await designPagesPdf(doc.values, ids as string[], use.drawing, {
      textReport,
      ...(opts.dpi && opts.dpi > 0 ? { dpi: opts.dpi } : {}),
      info: {
        creator, author: m?.author || creator,
        ...(m?.tool ? { title: m.tool } : {}),
        ...(m?.description ? { subject: m.description } : {}),
        ...(m ? { keywords: pdfKeywords(m).join(', ') } : {}),
        ...(opts.hiddenText === false ? { hiddenText: false } : {}),
      },
      place: (frame) => {
        const w = toPoints({ value: frame.width, unit: 'px' }), h = toPoints({ value: frame.height, unit: 'px' });
        const g = printGeometryForSize(w, h, opts, opts.palette);
        geos.push(g);
        return g ? { size: g.page, artwork: g.artwork } : { size: { w, h } };
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'RenderIntegrityError') throw error;
    return { reason: `the drawing could not be compiled (${error instanceof Error ? error.message : String(error)})` };
  }
  if (!out.pdf) return { reason: `a page holds features the drawing operations or PDF do not carry yet: ${[...new Set(out.findings.map((f) => `${f.feature} (${f.id})`))].join(', ')}` };
  const bleed = parseDimension(opts.bleed);
  const hasGeo = (bleed ? toPoints(bleed) : 0) > 0 || opts.cropMarks || opts.registrationMarks || opts.bleedMarks || opts.colorBars || opts.provenance;
  // The mark font holds WinAnsi letters only. A name in another script goes in as a
  // picture of the words, which a browser makes, so such a page goes to the browser tier.
  const labels = hasGeo ? provenanceLabels(opts.meta) : null;
  if (labels && geos.some((g) => g?.primitives.labels?.length) && (await labelsBeyondStandardFont(labels)).length) {
    return { reason: 'the print marks hold letters the mark font does not have' };
  }
  // Every credentialed picture the document places, the pictures on other pages too, as on the web shell.
  const ingredients = await use.ingredients(doc.values);
  try {
    const finished = await finishPdfX(out.pdf, opts, {
      intentKind: 'srgb', log: (level, message) => host.log?.(level, message),
      ...(hasGeo ? { geos, space: 'rgb', labels } : {}),
    });
    // Encryption is last. The caller must skip its C2PA update on encrypted bytes.
    const pdf = opts.strongPassword ? await encryptPdfStrong(finished, opts.strongPassword) : finished;
    host.log?.('info', `Design PDF export: ${ids.length} pages drawn from the drawing operations without a browser.`);
    opts.onTextReport?.(await reportWithStandIns(textReport.report(), host.text));
    return { pdf, ingredients };
  } catch (error) {
    throw new PdfFinishingError(error);
  }
}
