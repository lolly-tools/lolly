// SPDX-License-Identifier: MPL-2.0
/**
 * profile: the Connected services card.
 *
 * Every function takes the shared `pv: ProfileViewCtx` first (see context.ts). Sibling
 * calls in this file are direct; a call into another module, and every use of a
 * function as a value (an event listener), goes through `pv.<module>.<fn>`. Extracted verbatim
 * from mountProfile() by scripts/split-closure.ts.
 */
import { bindOp, type ProfileViewCtx } from './context.ts';

export const loadConnections = async (pv: ProfileViewCtx): Promise<void> => {
  const { host, viewEl } = pv;
  if (pv.connectionsLoaded) return;
  pv.connectionsLoaded = true;
  const body = viewEl.querySelector<HTMLElement>('#connections-body');
  if (!body) return;
  const { mountConnectionsBody } = await import('../profile-connections.ts');
  await mountConnectionsBody(body, host as Parameters<typeof mountConnectionsBody>[1],
    { onSummary: text => pv.summaries.setSummary('connections-section', text), openSync: pv.focusSync, service: pv.focusService });
  pv.focusSync = false;
  pv.focusService = null;
};
/** Load the connected-services card when it is first expanded. */
export function wireConnectionsToggle(pv: ProfileViewCtx): void {
  const { connectionsDetails } = pv;
  connectionsDetails?.addEventListener('toggle', () => { if (connectionsDetails!.open) void pv.connections.loadConnections(); });
  if (connectionsDetails?.open) void pv.connections.loadConnections();
}

export function connectionsOps(pv: ProfileViewCtx) {
  return {
    loadConnections: bindOp(pv, loadConnections),
    wireConnectionsToggle: bindOp(pv, wireConnectionsToggle),
  };
}
