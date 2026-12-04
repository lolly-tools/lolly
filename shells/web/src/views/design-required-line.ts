// SPDX-License-Identifier: MPL-2.0
/**
 * Insert required line in Lolly Design (plan 386 M2): reads approved `required-line`
 * rules from the active design system (filtered to the piece's communication kind
 * when stated) and builds a text layer carrying the rule's wording, minimum size
 * floor, and `line` id.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { brandSystemOf } from '../../../../engine/src/brand-system.ts';
import { readCommunication } from '../../../../engine/src/communications.ts';
import { requiredLineParameters } from '../../../../engine/src/communication-rules.ts';
import type { Box, FrameFields } from './free-canvas-math.ts';
import { activeFrameIdFor } from './free-canvas-math.ts';
import { t } from '../i18n.ts';

export interface RequiredLineOption {
  ruleId: string;
  lineId: string;
  label: string;
  text: string;
  minSizePx: number;
  minSizePt?: number;
  communications: string[];
}

export interface BuildRequiredLineOpts {
  boxes: readonly Box[];
  frameId?: string;
  canvasWidth?: number;
  canvasHeight?: number;
  documentUnit?: string;
}

/** Whether a Design box carries a required-line rule marker (fixed in Share with rules). */
export function isRequiredLineBox(box: Record<string, unknown> | null | undefined): boolean {
  return !!box && typeof box.line === 'string' && box.line.trim().length > 0;
}

/** Approved `required-line` rules offered for insertion, filtered by communication kind when stated. */
export function requiredLinesFor(doc: unknown, communication?: string | null): RequiredLineOption[] {
  const system = brandSystemOf(doc);
  if (!system) return [];
  const comm = readCommunication(communication);
  const seen = new Set<string>();
  const out: RequiredLineOption[] = [];

  for (const rule of system.rules) {
    if (rule.kind !== 'required-line' || rule.review?.state !== 'approved') continue;
    const params = requiredLineParameters(rule.parameters);
    if (!params) continue;
    if (comm && !params.communications.includes(comm) && !params.communications.includes('*')) continue;
    const lineId = params.line ?? params.relation ?? rule.id;
    if (seen.has(lineId)) continue;
    seen.add(lineId);
    out.push({
      ruleId: rule.id,
      lineId,
      label: rule.label,
      text: params.text,
      minSizePx: params.minSize?.px ?? 14,
      ...(params.minSize?.pt ? { minSizePt: params.minSize.pt } : {}),
      communications: [...params.communications],
    });
  }
  return out;
}

/** Load available required lines from `host.tokens`. */
export async function loadRequiredLines(
  host: Pick<HostV1, 'tokens'> | undefined,
  communication?: string | null,
): Promise<RequiredLineOption[]> {
  try {
    const tokenApi = host?.tokens as { raw?(): Promise<unknown>; snapshot?(): Promise<{ document: unknown }> } | undefined;
    const doc = tokenApi?.raw ? await tokenApi.raw() : tokenApi?.snapshot ? (await tokenApi.snapshot()).document : null;
    return doc ? requiredLinesFor(doc, communication) : [];
  } catch {
    return [];
  }
}

/** Build a Design text box carrying a required line, sized to meet its `minSize` floor inside the active frame. */
export function buildRequiredLineBox(option: RequiredLineOption, opts: BuildRequiredLineOpts): Box {
  const frames = opts.boxes.filter(b => b.kind === 'frame' && !b.hidden);
  const frame = (opts.frameId ? frames.find(b => String(b.id) === opts.frameId) : undefined) ?? frames[0];
  const frameX = frame ? Number(frame.x) || 0 : 0;
  const frameY = frame ? Number(frame.y) || 0 : 0;
  const frameW = frame ? Math.max(160, Number(frame.w) || 1080) : Math.max(160, opts.canvasWidth ?? 1080);
  const frameH = frame ? Math.max(80, Number(frame.h) || 1080) : Math.max(80, opts.canvasHeight ?? 1080);

  const physical = ['mm', 'cm', 'in', 'pt'].includes(opts.documentUnit ?? 'px');
  const minForUnit = physical && option.minSizePt ? Math.ceil((option.minSizePt * 96) / 72) : Math.ceil(option.minSizePx);
  const fontSize = Math.max(12, minForUnit, Math.ceil(option.minSizePx));

  const pad = Math.min(40, Math.max(12, Math.round(Math.min(frameW, frameH) * 0.04)));
  const w = Math.max(120, frameW - pad * 2);
  const h = Math.min(frameH - pad * 2, Math.max(40, Math.ceil(fontSize * 2.4)));
  const x = frameX + pad;
  const y = frameY + Math.max(pad, frameH - h - pad);

  return {
    id: `line-${option.lineId}-${crypto.randomUUID().slice(0, 6)}`,
    kind: 'text',
    name: option.label || option.lineId,
    text: option.text,
    plainText: true,
    line: option.lineId,
    fontSize,
    x,
    y,
    w,
    h,
    opacity: 1,
    ...(frame ? { frame: String(frame.id) } : {}),
  };
}

/** Append an "Insert required line" row to an open Add menu popover when the design system defines required lines. */
export function attachRequiredLineAddItem(opts: {
  popover: HTMLElement | null;
  anchor: HTMLElement;
  host: Pick<HostV1, 'tokens'> | undefined;
  communication?: string | null;
  iconHtml: string;
  getBoxes(): Box[];
  getSelection(): ReadonlySet<string>;
  frameFields?: () => FrameFields;
  getDocumentUnit?(): string;
  commitBox(box: Box): void;
  spawnSubmenu(anchor: HTMLElement, items: Array<{ label: string; icon?: string; run: () => void }>): void;
  closePopover(): void;
}): void {
  const { popover, anchor, host, communication, iconHtml } = opts;
  if (!popover || !host?.tokens) return;
  void loadRequiredLines(host, communication).then(lines => {
    if (!lines.length || !popover.isConnected) return;
    const insertOption = (option: RequiredLineOption): void => {
      const boxes = opts.getBoxes();
      const frameId = opts.frameFields
        ? (activeFrameIdFor(boxes, opts.getSelection(), opts.frameFields()) ?? undefined)
        : undefined;
      const box = buildRequiredLineBox(option, {
        boxes,
        frameId,
        documentUnit: opts.getDocumentUnit?.(),
      });
      opts.commitBox(box);
      opts.closePopover();
    };
    const doc = popover.ownerDocument;
    const sep = doc.createElement('div');
    sep.className = 'fc-pop-sep';
    sep.setAttribute('role', 'separator');
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'fc-pop-item';
    btn.setAttribute('role', 'menuitem');
    btn.dataset.pop = 'insert-required-line';
    const icWrap = doc.createElement('span');
    icWrap.className = 'fc-pop-ic';
    const ns = 'http://www.w3.org/2000/svg';
    const svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    const poly = doc.createElementNS(ns, 'polyline');
    poly.setAttribute('points', '4 7 4 4 20 4 20 7');
    const foot = doc.createElementNS(ns, 'line');
    foot.setAttribute('x1', '9'); foot.setAttribute('y1', '20'); foot.setAttribute('x2', '15'); foot.setAttribute('y2', '20');
    const stem = doc.createElementNS(ns, 'line');
    stem.setAttribute('x1', '12'); stem.setAttribute('y1', '4'); stem.setAttribute('x2', '12'); stem.setAttribute('y2', '20');
    svg.append(poly, foot, stem);
    icWrap.append(svg);
    const labelSpan = doc.createElement('span');
    labelSpan.textContent = t('Insert required line');
    btn.append(icWrap, labelSpan);
    btn.addEventListener('click', () => {
      if (lines.length === 1) {
        insertOption(lines[0]!);
        return;
      }
      opts.spawnSubmenu(anchor, lines.map(line => ({
        label: line.label,
        icon: iconHtml,
        run: () => insertOption(line),
      })));
    });
    popover.append(sep, btn);
  });
}
