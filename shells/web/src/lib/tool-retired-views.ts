// SPDX-License-Identifier: MPL-2.0
/**
 * Tools that retired into a view of the app. A tool id is a permanent contract, so
 * each of these still loads with its values (a share link, the CLI, MCP). A bare
 * open, with no query, is a person looking for the tool, so it opens the view.
 */
export const RETIRED_INTO_VIEW: Record<string, { route: string; name: string }> = {
  claim: { route: '#/verify', name: 'Verify' },
  'strip-data': { route: '#/verify', name: 'Verify' },
  'convert-image': { route: '#/convert', name: 'Convert' },
  'font-convert': { route: '#/convert', name: 'Convert' },
  'color-palette': { route: '#/lab', name: 'Colour Lab' },
};

/** The view a bare open of `id` goes to, or null when the tool itself should open. */
export function retiredViewRoute(id: string, query: string | undefined): string | null {
  if (query) return null;
  return Object.hasOwn(RETIRED_INTO_VIEW, id) ? RETIRED_INTO_VIEW[id]!.route : null;
}
