// SPDX-License-Identifier: MPL-2.0
/**
 * Tools whose work moved into a view built into the app. The tool keeps its id and
 * keeps opening with values (a share link, the CLI and saved projects carry them), so:
 * a bare open of the tool goes to the view (main.ts), and an open with values shows a
 * line saying where the work now lives (views/tool-retired-notice.ts). `name` is the
 * view's English name; the notice translates the sentence around that name.
 */
export const RETIRED_INTO_VIEW: Record<string, { route: string; name: string }> = {
  'convert-image': { route: '#/convert', name: 'Convert' },
  'font-convert': { route: '#/convert', name: 'Convert' },
};
