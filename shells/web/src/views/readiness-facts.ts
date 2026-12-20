// SPDX-License-Identifier: MPL-2.0
/** Collect only measurements available on the settled Design stage. */
import { preflight, PRINT_MARK_FORMATS, RASTER_FORMATS } from '../../../../engine/src/preflight.ts';
import { productionDigest } from '../../../../engine/src/production/contract.ts';
import type { Observation, Rendition, Target } from '../../../../engine/src/production/readiness.ts';
import { extractObjectText, type ConstrainedObject } from '../../../../engine/src/what-stays.ts';
import { fontCoversText } from '../bridge/font-coverage-load.ts';
import { isVectorImageSrc } from '../lib/placed-image.ts';
import { runDesignChecks } from './design-checks.ts';
import { captionGroup, transcriptWordsOf, ttsWordsOf } from './timeline-captions.ts';
import type { ActionsCtx } from './tool-actions/context.ts';

export const enabled = (v: unknown) => v === true || v === 'true' || v === '1';

function videoAsset(image: unknown) {
  const asset = image as Record<string, unknown> | undefined;
  const meta = asset?.meta as Record<string, unknown> | undefined;
  return [asset, meta].some(source => ['mime', 'mimeType', 'type', 'kind'].some(key =>
    /^video(?:\/|$)/i.test(String(source?.[key])))) || enabled(meta?.video);
}

export function snapshot(ta: ActionsCtx) {
  const { job } = ta.preflight.preflightJob();
  const model = ta.runtime.getModel();
  const value = (key: string) => model.find(i => i.id === key)?.value;
  const raw = value('boxes');
  const boxes = Array.isArray(raw) ? raw as ConstrainedObject[] : undefined;
  const textDocument = value('textDocument');
  return { job, boxes, textDocument, key: JSON.stringify([job.settings, ta.audioSel?.value, model.map(i => [i.id, i.value])]) };
}

export function layerAt(root: HTMLElement, id: string) {
  const matches = [...root.querySelectorAll<HTMLElement>('.lolly-box[data-box-id]')].filter(el => el.dataset.boxId === id);
  return matches.length === 1 ? matches[0] : undefined;
}

export async function collectReadiness(ta: ActionsCtx, target: Target) {
  await ta.runtime.whenSettled();
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  try { await document.fonts?.ready; } catch { /* Continue with mounted geometry. */ }
  const { job, boxes, textDocument, key } = snapshot(ta);
  const root = ta.canvasEl;
  const observations: Observation[] = [];
  const input: Rendition = { revision: await productionDigest(key), target, boxes, textDocument, observations };
  const visible = boxes?.filter(b => !b.hidden) ?? [];
  if (root && boxes) {
    const auditBoxes = boxes.map(b => b.kind === 'text' && !b.text?.trim()
      ? { ...b, text: extractObjectText(b, textDocument) } : b);
    const { mounted, structure } = await runDesignChecks(root, auditBoxes, {
      resolveFont: (style, words, place) => fontCoversText(style, words, ta.host.text, undefined, place),
    });
    for (const f of structure.findings) {
      if (f.id === 'design.layer.outside-artboard' || f.id === 'flow.overflow') {
        observations.push({ rule: 'crop', pass: false, objectId: f.layerId, evidence: f.message });
      }
    }
    if (target === 'document') {
      const ids = new Set(visible.filter(b => b.kind === 'text' || b.kind === 'image').map(b => b.id));
      const order = [...root.querySelectorAll<HTMLElement>('.lolly-box[data-box-id]')]
        .map(el => el.dataset.boxId!).filter(id => ids.has(id));
      if (order.length) input.readingOrder = order;
    }
    const text = structure.layers.filter(b => !b.hidden && b.id && b.kind === 'text' && b.text?.trim());
    for (const rule of ['overflow', 'fonts', 'contrast'] as const) {
      if (!text.length) break;
      const issues = mounted.findings.filter(f => f.id.includes(rule === 'fonts' ? 'font.' : rule));
      for (const f of issues) observations.push({ rule, objectId: f.layerId, evidence: f.message,
        pass: rule === 'fonts' || f.id.endsWith('-review') ? undefined : false,
        remedy: rule === 'contrast' ? 'contrast' : undefined });
      const covered = mounted.checked[rule] + (rule === 'contrast' ? mounted.manualContrastReview : 0);
      if (covered < text.length) observations.push({ rule, evidence: 'Some text layers could not be measured.' });
      else if (!issues.length) observations.push({ rule, pass: true, evidence: String(mounted.checked[rule]) });
    }
    if (target === 'story') {
      const safe: Record<string, boolean> = Object.create(null);
      const layers = new Map<string, HTMLElement | null>();
      for (const el of root.querySelectorAll<HTMLElement>('.lolly-box[data-box-id]')) {
        const id = el.dataset.boxId!;
        layers.set(id, layers.has(id) ? null : el);
      }
      for (const b of visible) {
        const el = layers.get(b.id);
        const frame = (typeof b.frame === 'string' && b.frame ? layers.get(b.frame) : root)?.getBoundingClientRect();
        const rect = el?.getBoundingClientRect();
        if (frame?.width && frame.height && rect?.width && rect.height) {
          safe[b.id] = rect.top >= frame.top + frame.height * .15 && rect.bottom <= frame.bottom - frame.height * .15
            && rect.left >= frame.left + frame.width * .05 && rect.right <= frame.right - frame.width * .05;
        }
      }
      input.safe = safe;
      const speech = visible.filter(b => {
        const meta = (b.image as { meta?: unknown })?.meta;
        return b.kind === 'audio' && !enabled(b.mute) && (String(b.group).startsWith('narration:') || ttsWordsOf(meta) || transcriptWordsOf(meta));
      });
      if (speech.length) {
        input.audio = 'speech';
        input.captions = speech.every(s => visible.some(b => b.group === captionGroup(s.id) && b.text?.trim()));
        input.transcript = speech.every(s => !!transcriptWordsOf((s.image as { meta?: unknown })?.meta));
      }
      const unknownAudio = ta.audioSel?.value || visible.some(b => {
        if (enabled(b.presentAudio)) return true;
        if (enabled(b.mute) || speech.includes(b)) return false;
        return b.kind === 'audio' || b.kind === 'video' ||
          (b.kind === 'image' && (layers.get(b.id)?.querySelector('video') || videoAsset(b.image)));
      });
      if (!speech.length && !unknownAudio) input.audio = 'silent';
      if (speech.length && unknownAudio) observations.push({ rule: 'other audio', evidence: 'Check other tracks for speech.' });
    }
  }
  if (target === 'print') {
    const { bleed, size, format } = job.settings;
    const physical = size?.unitDeclared && size.width?.unit && size.height?.unit && size.width.unit !== 'px' && size.height.unit !== 'px';
    const stage = job.stage?.known ? job.stage.value : undefined;
    // Use the stage index as the image key. Two placements can have the same display name.
    const labelled = stage?.rasterImages?.map((im, i) => ({ ...im, label: String(i) }));
    const findings = preflight(labelled && stage ? {
      ...job, stage: { known: true, value: { ...stage, rasterImages: labelled } },
    } : job).findings;
    const bleedIssue = findings.find(f => f.id === 'print.no-bleed');
    observations.push({ rule: 'bleed', pass: bleed.known && physical && PRINT_MARK_FORMATS.has(format) ? (bleed.value?.value ?? 0) > 0 : undefined,
      evidence: bleedIssue?.message ?? 'Check physical trim and bleed to prevent white edges.' });
    for (const f of findings.filter(f => f.id === 'print.effective-dpi')) observations.push({ rule: 'page DPI', pass: false, evidence: f.message });
    const images = [...root?.querySelectorAll('img') ?? []].filter(i => !isVectorImageSrc(i.currentSrc || i.src || ''));
    const measured = images.filter(i => i.naturalWidth && i.naturalHeight && i.getBoundingClientRect().width && i.getBoundingClientRect().height);
    const low = findings.filter(f => f.id === 'print.image-effective-dpi');
    for (const f of low) {
      const i = Number(f.evidence?.label);
      const objectId = measured.length === labelled?.length ? measured[i]?.closest<HTMLElement>('[data-box-id]')?.dataset.boxId : undefined;
      const label = stage?.rasterImages?.[i]?.label ?? 'Image';
      observations.push({ rule: 'image DPI', objectId, pass: false, evidence: `${label} has ${f.evidence?.effectiveDpi} DPI at this size. Use at least ${f.evidence?.floor} DPI to avoid soft edges.` });
    }
    if (!physical || !stage?.canvasCssW || (stage.pageBoxes ?? 1) > 1 || (!RASTER_FORMATS.has(format) && !PRINT_MARK_FORMATS.has(format))
      || measured.length !== labelled?.length || images.length !== measured.length || visible.filter(b => b.kind === 'image').length > (root?.querySelectorAll('img').length ?? 0)) {
      observations.push({ rule: 'image DPI', evidence: 'Need physical size and a single measured page.' });
    } else if (!low.length) observations.push({ rule: 'image DPI', pass: true, evidence: String(measured.length) });
  }
  return { input, key, format: job.settings.format };
}
