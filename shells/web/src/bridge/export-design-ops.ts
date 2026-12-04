// SPDX-License-Identifier: MPL-2.0
import { createTextReport } from '@lolly/engine';
/**
 * A Design frame exported as SVG from the engine's drawing operations (plan 295, P3d).
 *
 * The authored document travels on `ExportOpts.sourceDocument`; this module lends the
 * engine what only the web shell has (the HarfBuzz text API, the font registry, the
 * asset host and the live page's colours) and returns the page the operations draw.
 * It returns null, and logs why, whenever the operations do not carry everything the
 * page shows (a finding), or the export is not one frame: the caller then draws the page
 * with the DOM walker, as before. The choice is never silent.
 */
import { createHostTextShaper, extractC2paStore, parseDimension, pdfKeywords, prepareC2paIngredientFromStore, sfntVerticalMetrics, toCssLength, toCssPx, toPoints } from '@lolly/engine';
import type { TextFontMetricsV1 } from '@lolly/engine';
import type { TextMeasureFontsV1 } from '@lolly-tools/core/text-measure-v1';
import { _host, exportDims, type ExportOpts } from './export-shared.ts';
import { parseFontFamilies, resolveVectorFont } from './font-registry.ts';
import type { DesignPageSvg, DesignPageSvgHost, DesignPdfPlacement } from '../../../../engine/src/design-page-svg.ts';
import type { PrintGeometry } from '../../../../engine/src/print-marks.ts';
import { textStrikeMetrics } from './text-drawing-facts.ts';
import { COMPATIBILITY_VECTOR_RENDERER, designOperationsRenderer, type DesignExportRoute } from '../../../../engine/src/design-export-route.ts';
import { DESIGN_DRAW_VERSION } from '../../../../engine/src/design-draw.ts';
import { exportRouteChoice } from '../feature-flags.ts';

const log = (message: string): void => { _host?.log?.('info', message); };

/** Which renderer drew a Design page, for the export's credential (plan 326). */
function recordRoute(opts: ExportOpts, route: Extract<DesignExportRoute, 'operations' | 'compatibility'>): void {
  opts._exportRoute = { route, renderer: route === 'operations' ? designOperationsRenderer(DESIGN_DRAW_VERSION) : COMPATIBILITY_VECTOR_RENDERER };
}

/** Why a page is drawn by the walker, as one sentence. */
function walkerBecause(opts: ExportOpts, reason: string): null {
  recordRoute(opts, 'compatibility');
  log(`Design SVG export: drawn by the DOM walker because ${reason}.`);
  return null;
}

/** The brand's font families by slot, as the canvas reads them from its custom properties. */
function fontsOf(node: Element): TextMeasureFontsV1 | undefined {
  const style = getComputedStyle(node);
  const first = (name: string): string | undefined => parseFontFamilies(style.getPropertyValue(name))[0];
  const brand = first('--font-brand');
  if (!brand) return undefined;
  const mono = first('--font-mono'), display = first('--font-display'), italic = first('--font-italic');
  return { brand, ...(mono ? { mono } : {}), ...(display ? { display } : {}), ...(italic ? { italic } : {}) };
}

/** A colour the page writes as `var(...)`, read as the colour the live page computes. */
function colorResolver(node: Element): (css: string) => string | null {
  const cache = new Map<string, string | null>();
  return (css) => {
    if (cache.has(css)) return cache.get(css)!;
    const probe = document.createElement('span');
    probe.style.color = css;
    let out: string | null = null;
    if (probe.style.color) {
      probe.style.display = 'none';
      node.appendChild(probe);
      out = getComputedStyle(probe).color || null;
      probe.remove();
    }
    cache.set(css, out);
    return out;
  };
}

/**
 * The instant the operations draw a page at, read from the live page. While every row
 * of the page stands as authored, every row is drawn at rest (`null`): that is how a
 * page export of a deck lifts the sequence clock's hiding and poses each page at its
 * rest moment before the shot (wiring.ts). While the clock hides a row (`seq-off`,
 * OFF_CLASS in sequence-dom.ts) or holds one part way through a move (an enter, an
 * exit, a keyframe, text arriving a unit at a time), the page shows a moment the
 * operations do not draw, so the walker draws the page as it stands.
 */
export async function liveStillInstant(pages: readonly Element[]): Promise<{ at: null } | { reason: string }> {
  const TIMED = '[data-t-start],[data-t-kf],[data-t-hold],[data-t-z],[data-t-rx],[data-t-ry]';
  const timed: Element[] = [];
  for (const page of pages) {
    if (page.classList?.contains('seq-off') || page.querySelector?.('.seq-off')) return { reason: 'the sequence clock hides some of its layers at this moment' };
    if (page.matches?.(TIMED)) timed.push(page);
    timed.push(...(page.querySelectorAll?.(TIMED) ?? []));
  }
  if (!timed.length) return { at: null };
  const { authoredStyleOf, sequencePoseOf } = await import('./sequence-dom.ts');
  const same = (a: string, b: string) => (a.trim() === 'none' ? '' : a.trim()) === (b.trim() === 'none' ? '' : b.trim());
  const opacity = (v: string) => { const n = Number.parseFloat(v); return Number.isFinite(n) ? n : 1; };
  for (const el of timed) {
    const box = el as HTMLElement;
    const authored = authoredStyleOf(box);
    const posed = sequencePoseOf(box) !== null
      || (authored !== null && (Math.abs(opacity(box.style.opacity) - opacity(authored.opacity)) > 1e-3 || !same(box.style.transform, authored.transform) || !same(box.style.filter, authored.filter)))
      || box.querySelector?.('.lly-u[style*="opacity"],.lly-u[style*="transform"]') !== null;
    if (posed) return { reason: 'the sequence clock holds some of its layers part way through a move at this moment' };
  }
  return { at: null };
}

const MOTION = /\.(json|lottie|mp4|m4v|mov|webm)($|\?|#)/i;
const SOUND = /\.(mp3|wav|ogg|m4a|flac)($|\?|#)/i;

/**
 * What the engine needs from this shell to draw `node`'s pages: shaping, outlines, pictures,
 * fonts and colours. A credentialed picture's manifest goes into `opts._ingredientSink`.
 */
export function pageHost(node: Element, opts: ExportOpts, text: NonNullable<NonNullable<typeof _host>['text']>, assets: NonNullable<typeof _host>['assets']): DesignPageSvgHost {
  const metrics = new Map<string, Promise<TextFontMetricsV1 | undefined>>();
  const shaper = createHostTextShaper({
    toPath: (o) => text.toPath(o),
    ...(text.characters ? { characters: (url: string) => text.characters!(url) } : {}),
    face: async (family, weight, italic, runText) => {
      const font = await resolveVectorFont({ fontFamily: JSON.stringify(family), fontWeight: String(weight), fontStyle: italic ? 'italic' : 'normal' }, runText);
      return font ? { url: font.url, ...(font.variations ? { variations: font.variations } : {}) } : null;
    },
    metrics: (url) => {
      let hit = metrics.get(url);
      if (!hit) {
        hit = fetch(url).then(async (r) => (r.ok ? sfntVerticalMetrics(new Uint8Array(await r.arrayBuffer())) ?? undefined : undefined)).catch(() => undefined);
        metrics.set(url, hit);
      }
      return hit;
    },
  });

  const picture = async (ref: string) => {
    // A treated asset is resolved by the runtime with the document's token choices; leave it to the walker.
    if (ref.includes('?')) return null;
    const asset = await assets.get(ref).catch(() => null);
    if (!asset?.url) return null;
    const type = String(asset.type ?? '');
    const meta = (asset as { meta?: { animated?: unknown; tags?: unknown } }).meta;
    if (type === 'audio' || SOUND.test(asset.url) || SOUND.test(ref)) return { media: 'audio' as const };
    if (type === 'lottie' || type === 'video' || MOTION.test(asset.url) || meta?.animated === true || (Array.isArray(meta?.tags) && meta.tags.includes('animated'))) return { media: 'motion' as const };
    const response = await fetch(asset.url).catch(() => null);
    if (!response?.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    // A credentialed bitmap's own manifest also travels as an ingredient of the export's,
    // as the walker records it, so Verify reads the source's credentials either way.
    if (opts._ingredientSink) {
      try {
        const store = extractC2paStore(bytes);
        const ingredient = store && prepareC2paIngredientFromStore(store.store, store.format);
        if (ingredient && !opts._ingredientSink.some((p) => p.activeLabel === ingredient.activeLabel)) opts._ingredientSink.push({ ...ingredient, relationship: 'componentOf' });
      } catch { /* not a credentialed bitmap */ }
    }
    // The browser can size a format the header reader does not know.
    const bitmap = await createImageBitmap(new Blob([bytes as BlobPart])).catch(() => null);
    const size = bitmap ? { width: bitmap.width, height: bitmap.height } : {};
    bitmap?.close();
    return { bytes, ...size };
  };

  const fonts = fontsOf(node);
  const strikeMetrics = textStrikeMetrics(text);
  return {
    shaper,
    ...(opts.convertPaths !== false ? { toPath: (o: Parameters<typeof text.toPath>[0]) => text.toPath(o) } : {}),
    ...(opts.convertPaths !== false && strikeMetrics ? { strikeMetrics } : {}),
    picture,
    resolveColor: colorResolver(node),
    ...(fonts ? { fonts } : {}),
  };
}

/** The reasons a page holds features the operations or PDF do not carry, as one phrase. */
const findingList = (findings: ReadonlyArray<{ feature: string; id: string }>): string => [...new Set(findings.map((f) => `${f.feature} (${f.id})`))].join(', ');

/**
 * The page the operations draw, or null when the page belongs to the walker. `node` is the
 * element the export was asked for; only a single frame page qualifies.
 */
export async function designOpsSvg(node: Element, opts: ExportOpts): Promise<Blob | null> {
  const doc = opts.sourceDocument;
  if (doc?.toolId !== 'design') return null;
  if ((await exportRouteChoice()) === 'legacy') return walkerBecause(opts, 'the compatibility route is forced');
  const frameId = node.getAttribute('data-frame-id');
  if (!frameId) return walkerBecause(opts, 'the export is not a single frame');
  // The watermark is an overlay the export adds to the live page, which the walker draws.
  if (opts.watermark) return walkerBecause(opts, 'the export carries a watermark');
  const text = _host?.text;
  if (!text || !_host?.assets) return walkerBecause(opts, 'this shell has no text or asset host');
  const instant = await liveStillInstant([node]);
  if ('reason' in instant) return walkerBecause(opts, instant.reason);
  const d = exportDims(node, opts);
  const { designPageSvg } = await import('../../../../engine/src/design-page-svg.ts');
  const textReport = createTextReport(opts.convertPaths === false ? 'live' : 'outline');
  let page: DesignPageSvg;
  try {
    page = await designPageSvg(doc.values, frameId, pageHost(node, opts, text, _host.assets), {
      textReport,
      at: instant.at,
      dpi: d.dpi,
      size: { width: toCssLength(d.w), height: toCssLength(d.h), px: { w: toCssPx(d.w), h: toCssPx(d.h) } },
      meta: opts.meta,
    });
  } catch (error) {
    return walkerBecause(opts, `the drawing could not be compiled (${error instanceof Error ? error.message : String(error)})`);
  }
  if (page.findings.length) return walkerBecause(opts, `the page holds features the drawing operations do not carry yet: ${findingList(page.findings)}`);
  for (const face of textReport.report().faces) opts._textReport?.add(face, face.runs);
  recordRoute(opts, 'operations');
  log(`Design SVG export: frame ${frameId} drawn from the drawing operations.`);
  return new Blob([page.svg], { type: 'image/svg+xml' });
}

/**
 * A Design document's pages as one PDF from the operations, before the finishing pass,
 * or null when any page belongs to the walker. `place` gives each page's size and
 * artwork box in points, print geometry included.
 */
export async function designOpsPdf(pageEls: readonly Element[], opts: ExportOpts, place: DesignPdfPlacement): Promise<Uint8Array | null> {
  const doc = opts.sourceDocument;
  if (doc?.toolId !== 'design') return null;
  const why = (reason: string) => { recordRoute(opts, 'compatibility'); log(`Design PDF export: drawn by the DOM walker because ${reason}.`); return null; };
  if ((await exportRouteChoice()) === 'legacy') return why('the compatibility route is forced');
  const ids = pageEls.map((el) => el.getAttribute('data-frame-id'));
  if (!ids.length || ids.some((id) => !id)) return why('a page is not a Design frame');
  if (opts.watermark) return why('the export carries a watermark');
  if (opts.convertPaths === false) return why('the export keeps its words as live text');
  const text = _host?.text;
  if (!text || !_host?.assets) return why('this shell has no text or asset host');
  const instant = await liveStillInstant(pageEls);
  if ('reason' in instant) return why(instant.reason);
  const { designPagesPdf } = await import('../../../../engine/src/design-page-svg.ts');
  const m = opts.meta;
  const creator = m?.software || 'Lolly';
  let out: { pdf: Uint8Array | null; findings: ReadonlyArray<{ feature: string; id: string }> };
  try {
    out = await designPagesPdf(doc.values, ids as string[], pageHost(pageEls[0]!, opts, text, _host.assets), {
      textReport: opts._textReport,
      at: instant.at,
      ...((opts.dpi as number) > 0 ? { dpi: opts.dpi as number } : {}),
      // The document information the walker's PDF carries (applyPdfMeta).
      info: {
        creator, author: m?.author || creator,
        ...(m?.tool ? { title: m.tool } : {}),
        ...(m?.description ? { subject: m.description } : {}),
        ...(m ? { keywords: pdfKeywords(m).join(', ') } : {}),
        ...(opts.hiddenText === false ? { hiddenText: false } : {}),
      },
      place,
    });
  } catch (error) {
    return why(`the drawing could not be compiled (${error instanceof Error ? error.message : String(error)})`);
  }
  if (!out.pdf) return why(`a page holds features the drawing operations or PDF do not carry yet: ${findingList(out.findings)}`);
  recordRoute(opts, 'operations');
  log(`Design PDF export: ${ids.length} page${ids.length === 1 ? '' : 's'} drawn from the drawing operations.`);
  return out.pdf;
}

/** The pieces of the walked multi-page PDF that `export.ts` lends a drawn Design PDF. */
export interface DesignPdfFinishing<Labels> {
  geometry(trimWpt: number, trimHpt: number, opts: ExportOpts, palette: ExportOpts['palette']): PrintGeometry | null;
  labels(meta: ExportOpts['meta']): Labels | null;
  finish(bytes: Uint8Array, opts: ExportOpts, settings: { intentKind: string; geos?: (PrintGeometry | null)[]; space?: string; labels?: Labels | null }): Promise<Blob>;
}

/**
 * Design pages written by the engine from its drawing operations, then finished exactly
 * as the walked multi-page PDF is: the same per-page print geometry (the artwork scaled
 * into the bleed box), marks, page boxes and PDF/X-4 metadata. Null hands the document
 * to the walker.
 */
export async function renderDesignOpsPdf<Labels>(pageEls: Element[], opts: ExportOpts, use: DesignPdfFinishing<Labels>): Promise<Blob | null> {
  const bleedPt = (() => { const b = parseDimension(opts.bleed); return b ? toPoints(b) : 0; })();
  const hasGeo = bleedPt > 0 || Boolean(opts.cropMarks) || Boolean(opts.registrationMarks) || Boolean(opts.bleedMarks) || Boolean(opts.colorBars) || Boolean(opts.provenance);
  // The walker locks a document with the standard password only when it has no print
  // geometry, and then skips the finishing pass; the operations follow the same rule.
  if (opts.password && hasGeo && opts.sourceDocument?.toolId === 'design') {
    recordRoute(opts, 'compatibility');
    log('Design PDF export: drawn by the DOM walker because the export carries a standard password and print geometry.');
    return null;
  }
  const geos: (PrintGeometry | null)[] = [];
  const bytes = await designOpsPdf(pageEls, opts, (frame) => {
    const w = toPoints({ value: frame.width, unit: 'px' }), h = toPoints({ value: frame.height, unit: 'px' });
    const g = use.geometry(w, h, opts, opts.palette);
    geos.push(g);
    return g ? { size: g.page, artwork: g.artwork } : { size: { w, h } };
  });
  if (!bytes) return null;
  if (opts.password) {
    // The 40-bit tier is a final pass over finished bytes (export-pdf-rc4.ts), as the
    // walker's writer applies it; like the walker, the locked document skips PDF/X.
    _host?.log?.('info', 'pdf: password-locked export - skipping PDF/X finishing (pdf-lib cannot rewrite an encrypted document)');
    const { encryptPdfRc4 } = await import('./export-pdf-rc4.ts');
    return new Blob([await encryptPdfRc4(bytes, opts.password, ['print']) as BlobPart], { type: 'application/pdf' });
  }
  return await use.finish(bytes, opts, hasGeo
    ? { intentKind: 'srgb', geos, space: 'rgb', labels: use.labels(opts.meta) }
    : { intentKind: 'srgb' });
}
