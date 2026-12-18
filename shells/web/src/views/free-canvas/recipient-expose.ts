// SPDX-License-Identifier: MPL-2.0
/**
 * 1-click "Make editable for recipient" toggle on Design's selection context bar (.fc-ctxbar).
 * Lets an author expose or unexpose a selected text or image layer for recipients in place
 * without leaving the canvas or hunting through Inspector > Rules.
 */
import type { Runtime } from '../../../../../engine/src/runtime.ts';
import { t } from '../../i18n.ts';
import { getDesignToolDraft } from '../../lib/design-tool-draft.ts';
import { icon as uiIcon } from '../../lib/icons.ts';
import { escape as escapeText } from '../../utils.ts';
import { isRequiredLineBox } from '../design-required-line.ts';
import type { Box } from '../free-canvas-math.ts';
import type { FcCtx } from './context.ts';

export type RecipientProperty = 'text' | 'image';

/** Determine whether a single selected layer can be toggled as a recipient field. */
export function recipientPropertyOf(
  fc: FcCtx,
  boxes: Box[],
  idx: number[],
  canText: boolean,
  canImage: boolean,
  audioPick: boolean,
): { layerId: string; property: RecipientProperty; exposed: boolean } | null {
  if (!fc.rules || idx.length !== 1 || audioPick) return null;
  const first = boxes[idx[0]!];
  if (!first || isRequiredLineBox(first)) return null;
  const layerId = String(first[fc.cfg.idField] ?? '');
  if (!layerId) return null;
  const kind = String(first[fc.cfg.kindField] ?? '');
  if (kind === 'frame' || kind === 'webcam' || kind === 'audio') return null;
  const isText = canText && (kind === 'text' || Boolean(fc.cfg.textField && first[fc.cfg.textField]));
  const isImage = !isText && canImage && (kind === 'image' || Boolean(fc.cfg.imageField && first[fc.cfg.imageField]));
  if (!isText && !isImage) return null;
  const property: RecipientProperty = isText ? 'text' : 'image';
  const draft = getDesignToolDraft(fc.runtime as Runtime);
  const exposed = Boolean(
    draft?.inputs.some((f) => f.targets.some((tg) => tg.layerId === layerId && (tg.property === 'text' || tg.property === 'image'))),
  );
  return { layerId, property, exposed };
}

/** Signature fragment for `ctxValueSig` so toggling or undoing recipient fields updates `.fc-ctxbar`. */
export function recipientSigOf(fc: FcCtx, boxes: Box[], idx: number[]): string {
  if (!fc.rules || idx.length !== 1) return '';
  const first = boxes[idx[0]!];
  const layerId = first ? String(first[fc.cfg.idField] ?? '') : '';
  if (!layerId) return '';
  const draft = getDesignToolDraft(fc.runtime as Runtime);
  const exposed = Boolean(
    draft?.inputs.some((f) => f.targets.some((tg) => tg.layerId === layerId && (tg.property === 'text' || tg.property === 'image'))),
  );
  return exposed ? 'exposed:1' : 'exposed:0';
}

export function recipientCtxHtml(
  fc: FcCtx,
  boxes: Box[],
  idx: number[],
  canText: boolean,
  canImage: boolean,
  audioPick: boolean,
  compact: boolean,
): string {
  const info = recipientPropertyOf(fc, boxes, idx, canText, canImage, audioPick);
  if (!info) return '';
  const label = info.exposed ? t('Editable for recipient') : t('Make editable for recipient');
  const glyph = uiIcon('sliders', { size: 18 });
  if (compact) {
    const shortLabel = info.exposed ? t('Editable') : t('For recipient');
    return `<button type="button" class="fc-cbtn fc-cbtn-pill${info.exposed ? ' is-on' : ''}" data-cx="expose-input" data-cact="expose-input" data-expose-prop="${info.property}" aria-pressed="${info.exposed}" aria-label="${escapeText(label)}">${glyph}<span>${escapeText(shortLabel)}</span></button>`;
  }
  return `<button type="button" class="fc-cbtn${info.exposed ? ' is-on' : ''}" data-cx="expose-input" data-cact="expose-input" data-expose-prop="${info.property}" aria-pressed="${info.exposed}" data-tip="${escapeText(label)}" aria-label="${escapeText(label)}">${glyph}</button>`;
}
