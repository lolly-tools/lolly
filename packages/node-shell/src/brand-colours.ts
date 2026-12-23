// SPDX-License-Identifier: MPL-2.0
/** Which colours of a design system are the brand's own, for every shell. */

// The token layers a brand keeps for the interface rather than as colours of its
// own: the semantic slots, the document roles, the app chrome and the colourway
// leads. Lolly derives them from the brand's colours (brand-derive.ts) or the brand
// points them back at those colours, so in a colour library they read as clutter.
const ROLE_LAYERS = new Set(['semantic', 'role', 'chrome', 'colourway']);

/**
 * A test to run over a palette in order: true for a colour that is a role, or that
 * repeats a name and value already seen. A colour with no token path is always the
 * brand's own the first time.
 */
export function roleColourTest(): (colour: { path?: string; name: string; hex: string }) => boolean {
  const seen = new Set<string>();
  return ({ path, name, hex }) => {
    const key = `${name.toLowerCase()}\n${hex.toLowerCase()}`;
    if (ROLE_LAYERS.has(path?.split('.')[1] ?? '') || seen.has(key)) return true;
    seen.add(key);
    return false;
  };
}
