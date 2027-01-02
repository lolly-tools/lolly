// SPDX-License-Identifier: MPL-2.0

import { artwork } from './artwork';
import {
  dataCsv,
  dataDocument,
  dataIcs,
  dataMarkdown,
  makeState,
  type State,
  safeJson,
  updateTimes,
} from './model';

let latest: State | null = null;
let exportData: Record<string, string> = {};
function refreshData(s: State, target: Record<string, string>) {
  Object.assign(target, {
    json: JSON.stringify(dataDocument(s), null, 2),
    csv: dataCsv(s),
    markdown: dataMarkdown(s),
    ics: dataIcs(s),
  });
}
async function compute(ctx: any) {
  const inputs = Object.fromEntries(ctx.model.map((i: any) => [i.id, i.value]));
  const state = await makeState(inputs, ctx.host);
  // Artwork stays portable: even a shell without WebGL gets a complete SVG from hooks.
  latest = state;
  exportData = {};
  refreshData(state, exportData);
  return {
    _state: safeJson(state),
    _artwork: artwork(state),
    _data: exportData,
    // How long the reveal lasts, for the stage to carry. 0 for every other motion.
    tzClipMs: state.reveal?.clipMs || 0,
    // What the two overrides draw while they are left empty, for the web shell to
    // show on their chips: the theme's own background and text colours.
    autoColors: {
      background: { value: state.palette.auto.background, source: 'tool' },
      ink: { value: state.palette.auto.ink, source: 'tool' },
    },
  };
}
export const onInit = (ctx: any) => compute(ctx);
export const onInput = (ctx: any) => compute(ctx);
export async function beforeExport(ctx: any) {
  // A worker owns the input hooks. Use the accepted render even if a later
  // edit is still computing. Older hosts can supply only the input model.
  const state: State | null = ctx.extras
    ? (ctx.extras._state ? JSON.parse(ctx.extras._state) : null)
    : latest ?? await makeState(Object.fromEntries(ctx.model.map((i: any) => [i.id, i.value])), ctx.host);
  if (!state) throw new Error('Timezone is still loading.');
  if (state.error || state.places.some((p) => p.error))
    throw new Error(
      state.error ||
        state.places
          .filter((p) => p.error)
          .map((p) => `${p.label}: ${p.error}`)
          .join('\n')
    );
  if (state.inputs.timeMode === 'now') updateTimes(state, new Date());
  // The runtime keeps this plain nested extra by reference. Refresh it before the
  // sibling text template hydrates, without DOM access or a shell-specific export.
  refreshData(state, ctx.extras?._data ?? exportData);
}
