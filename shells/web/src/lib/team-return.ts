// SPDX-License-Identifier: MPL-2.0
import { validArrivalId } from './arrival-intent.ts';
import { toolAddressKey } from './tool-reload.ts';
import { getInstanceBase } from './instance.ts';
import { getSessionSource } from './session-source.ts';

export const TEAM_ORIGIN_STORAGE_KEY = 'lolly:team-origin';

export function mirrorScope() {
  const account = getSessionSource()?.scope;
  return account ? { account, instance: getInstanceBase() || location.origin } : {};
}

/** Hide the editor payload before any sign-in or tool mount. Only a matching
 * server read can restore the tab's edits. Otherwise follow the clean link. */
export function protectTeamReturn(win: Window) {
  const address = win.location.hash || win.location.pathname + win.location.search;
  let saved: { hash?: unknown; sessionId: string; projectId?: string; account?: string; instance?: string; rev?: number; toolId?: string; role?: string } | null;
  try { saved = JSON.parse(win.sessionStorage.getItem(TEAM_ORIGIN_STORAGE_KEY) || 'null'); }
  catch { return; }
  if (typeof saved?.hash !== 'string' || toolAddressKey(saved.hash) !== toolAddressKey(address)
    || typeof saved.sessionId !== 'string' || !validArrivalId(saved.sessionId)) return;
  const target = '#/team/' + saved.sessionId;
  win.history.replaceState(win.history.state, '', '/' + target);
  return async () => {
    const source = getSessionSource();
    if (!source?.scope || source.scope !== saved.account || mirrorScope().instance !== saved.instance
      || !saved.projectId || !Number.isSafeInteger(saved.rev) || win.location.hash !== target) return;
    const data = await source.fetchSession(saved.sessionId).catch(() => null);
    if (!data || data.id !== saved.sessionId || data.projectId !== saved.projectId || data.rev !== saved.rev
      || data.toolId !== saved.toolId || data.myRole !== saved.role || !['owner', 'manager', 'editor'].includes(data.myRole ?? '')
      || source !== getSessionSource() || mirrorScope().instance !== saved.instance || win.location.hash !== target) return;
    win.history.replaceState(win.history.state, '', address);
  };
}
