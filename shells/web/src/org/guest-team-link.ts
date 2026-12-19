// SPDX-License-Identifier: MPL-2.0
import { armWorkCollabMount } from '../lib/collab-live-mount.ts';
import { createWorkCollabHandle } from './collab-handle.ts';
import { createWorkCollabProvider, CROSS_ORIGIN_REASON, initWorkCollab } from './collab-provider.ts';
import { connectWorkCollabSession } from './collab-work-opener.ts';

/** The guest's socket receives the saved inputs from the room on admission. */
export async function openGuestTeamLink(sessionId: string, toolId: string, current: () => boolean): Promise<boolean> {
  await initWorkCollab();
  if (!current()) return false;
  const result = await connectWorkCollabSession({ sessionId, toolId, baseParts: [] }, {
    canJoin: current,
    stillWanted: current,
    wiring: () => ({
      crossOriginReason: CROSS_ORIGIN_REASON,
      makeHandle: provider => createWorkCollabHandle(provider),
      // Keep unsent guest edits in this tab for the lifetime of this invitation.
      makeProvider: id => createWorkCollabProvider(id, { store: {
        load: async () => null, save: async () => {}, clear: async () => {},
      } }),
    }),
  });
  if (!result.ok) return false;
  if (!current()) { result.connection.close(); return false; }
  if (!armWorkCollabMount(result.connection)) return false;
  window.location.replace(`#/tool/${encodeURIComponent(toolId)}?template=blank`);
  return true;
}
