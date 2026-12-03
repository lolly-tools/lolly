// SPDX-License-Identifier: MPL-2.0
import { fontStandInNotice } from '../../../../engine/src/font-assets.ts';
import { parseFontFamilies } from '@lolly-tools/node-shell/font-faces';
import { packFontStandIn, packFontStandIns } from '../lib/register-pack-fonts.ts';

/** The most text-holding elements one export reads for its notices. */
const MAX_ELEMENTS = 5000;

/**
 * For an export with no text report of its own (a raster still): one notice for each
 * family with no font file that its stand-in drew in `node` (plan 376), read from the
 * family each shown line of text asks for first. The vector formats say the same from
 * their text report.
 */
export function standInNotices(node: Element): string[] {
  if (!packFontStandIns().length || typeof getComputedStyle !== 'function' || !node.ownerDocument) return [];
  const said = new Map<string, string>();
  const seen = new Set<Element>();
  const walker = node.ownerDocument.createTreeWalker(node, 4 /* NodeFilter.SHOW_TEXT */);
  for (let text = walker.nextNode(); text && seen.size < MAX_ELEMENTS; text = walker.nextNode()) {
    const el = text.parentElement;
    if (!el || seen.has(el) || !text.textContent?.trim()) continue;
    seen.add(el);
    if (!el.getClientRects().length) continue;
    const family = parseFontFamilies(getComputedStyle(el).fontFamily)[0];
    const item = family ? packFontStandIn(family) : undefined;
    if (family && item && !said.has(item.asked.toLowerCase())) said.set(item.asked.toLowerCase(), fontStandInNotice(family, item.family, item.shared));
  }
  return [...said.values()];
}
