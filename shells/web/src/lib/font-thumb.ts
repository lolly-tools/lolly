// SPDX-License-Identifier: MPL-2.0
/**
 * A font asset's tile: two letters set in the face itself. Catalog and uploaded
 * fonts are registered with the page under their family name, so naming the
 * family is enough and the browser fetches the file only when the tile is drawn.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { escape as escapeText } from '../utils.ts';

/** The weight a tile is set in: the regular weight when the face has one, else the nearest end of its range. */
export function fontThumbWeight(weight: unknown): number {
  const parts = String(weight ?? '').trim().split(/\s+/).map(Number).filter(n => Number.isFinite(n) && n >= 1 && n <= 1000);
  if (!parts.length) return 400;
  const low = Math.min(...parts), high = Math.max(...parts);
  return Math.min(high, Math.max(low, 400));
}

/** The inline style that sets an element in the font, or an empty string when the record has no family. */
export function fontThumbStyle(ref: Pick<AssetRef, 'meta'>): string {
  const family = typeof ref.meta?.family === 'string' ? ref.meta.family.trim() : '';
  if (!family) return '';
  const quoted = `"${family.replace(/[\\"]/g, '\\$&').replace(/[\n\r\f]/g, ' ')}"`;
  const style = ref.meta?.style === 'italic' || ref.meta?.style === 'oblique' ? ref.meta.style : 'normal';
  return `font-family:${quoted};font-weight:${fontThumbWeight(ref.meta?.weight)};font-style:${style}`;
}

export function fontThumbHtml(ref: Pick<AssetRef, 'meta'> & { id?: string }, className: string, tag: 'span' | 'div' = 'span'): string {
  // An uploaded file is not an installed face: lib/font-tiles.ts loads it for its own tile.
  if (ref.id && ref.meta?.uploadedFont) return `<${tag} class="${escapeText(className)} font-thumb" data-font-tile="${escapeText(ref.id)}" aria-hidden="true">Aa</${tag}>`;
  const style = fontThumbStyle(ref);
  return `<${tag} class="${escapeText(className)} font-thumb"${style ? ` style="${escapeText(style)}"` : ''} aria-hidden="true">Aa</${tag}>`;
}
