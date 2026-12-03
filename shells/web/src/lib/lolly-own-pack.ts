// SPDX-License-Identifier: MPL-2.0
/**
 * Lolly's own two design systems, known by their tokens asset ids (plan 384, D1 a):
 * the starter an unbranded install runs on and Lolly Demo. The greeting that offers
 * "Make it yours" and Lolly's five swatches belongs to these two only, and the home
 * page shows no design system mark for them (D9 a), because the mark there is Lolly's
 * own already. Any other pack is somebody's brand.
 *
 * Two constants and no format change: a field on the tokens asset would need a schema
 * change and a catalog rebuild for every profile.
 */

/** The placeholder brand an unbranded install (Lolly Start) runs on until someone makes it theirs. */
export const LOLLY_STARTER_TOKENS_ID = 'lolly/tokens/brand';
/** Lolly Demo, Lolly's own design system on lolly.tools. */
export const LOLLY_DEMO_TOKENS_ID = 'lolly/tokens/demo';

/** Both ids, for a membership test. */
export const LOLLY_OWN_TOKENS_IDS: ReadonlySet<string> = new Set([LOLLY_STARTER_TOKENS_ID, LOLLY_DEMO_TOKENS_ID]);

/** Is this tokens asset id one of Lolly's own two packs? */
export function isLollyOwnPack(tokensId: string | null | undefined): boolean {
  return typeof tokensId === 'string' && LOLLY_OWN_TOKENS_IDS.has(tokensId);
}
