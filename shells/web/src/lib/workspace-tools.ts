// SPDX-License-Identifier: MPL-2.0
/**
 * The tools a connected workspace offers, set against the tools this app holds.
 *
 * Only the iOS App Store app needs this. Tool code comes from its own bundle there
 * (lib/instance.ts toolsAreBundled), while the workspace still decides which tools a
 * person gets. So the gallery shows the tools both have, and Settings lists the
 * tools only the workspace has, which open in a browser.
 *
 * The workspace's list is kept in localStorage beside the other catalog caches, so an
 * offline start shows the same tools as the last connected one. The list holds ids and
 * names, no tool code.
 */
import { getInstanceBase, initInstanceBase, toolsAreBundled } from './instance.ts';

/**
 * Whether a tool this app holds is left to the browser while a workspace is connected.
 *
 * Sandbox previews HTML and scripts a person wrote. A piece shared through a workspace
 * would be a program arriving from a server, which the iOS app never runs (App Review
 * Guideline 2.5.2). The rule covers the tool, not only shared pieces, so no route into a
 * shared document has to be found and closed one at a time. Without a workspace, Sandbox
 * works on iOS as everywhere.
 */
export function leftToBrowser(toolId: string): boolean {
  return toolId === 'sandbox' && toolsAreBundled() && !!getInstanceBase();
}

/** {@link leftToBrowser} for a caller that can run before the saved workspace is read: a
 *  frame inside a document boots the app afresh and opens its tool at once. */
export async function leftToBrowserNow(toolId: string): Promise<boolean> {
  if (toolId === 'sandbox' && toolsAreBundled()) await initInstanceBase();
  return leftToBrowser(toolId);
}

export interface OfferedTool { id: string; name: string }

const OFFERED_KEY = 'sbt-catalog:workspace-tools';

/** The tools a workspace's index lists for this person, or null when it has no list. */
export function offeredTools(indexText: string): OfferedTool[] | null {
  try {
    const { tools } = JSON.parse(indexText) as { tools?: unknown };
    if (!Array.isArray(tools)) return null;
    return tools
      .filter((tool): tool is { id: string; name?: unknown; listed?: unknown } => !!tool && typeof tool === 'object' && typeof (tool as { id?: unknown }).id === 'string')
      .filter(tool => tool.listed !== false)
      .map(tool => ({ id: tool.id, name: typeof tool.name === 'string' && tool.name ? tool.name : tool.id }));
  } catch { return null; }
}

/** Keep what `base` offers, or forget the list with null. */
export function rememberOfferedTools(base: string, offered: OfferedTool[] | null): void {
  try {
    if (offered) localStorage.setItem(OFFERED_KEY, JSON.stringify({ base, offered }));
    else localStorage.removeItem(OFFERED_KEY);
  } catch { /* storage off: the next sync asks again */ }
}

/** The list last kept for `base`; null for another workspace, or none kept. */
export function rememberedOfferedTools(base: string): OfferedTool[] | null {
  try {
    const kept = JSON.parse(localStorage.getItem(OFFERED_KEY) ?? 'null') as { base?: unknown; offered?: unknown } | null;
    return base && kept?.base === base && Array.isArray(kept.offered) ? kept.offered as OfferedTool[] : null;
  } catch { return null; }
}

/** The app's tools the workspace offers. With no list every tool stays. */
export function keepOffered<T extends { id: string }>(tools: readonly T[], offered: readonly OfferedTool[] | null): T[] {
  const ids = offered && new Set(offered.map(tool => tool.id));
  return tools.filter(tool => (!ids || ids.has(tool.id)) && !leftToBrowser(tool.id));
}

/** The tools the workspace offers and this app does not hold. */
export function notInThisApp(tools: readonly { id: string }[], offered: readonly OfferedTool[] | null): OfferedTool[] {
  const held = new Set(tools.map(tool => tool.id));
  return (offered ?? []).filter(tool => !held.has(tool.id));
}

/** The workspace's own address for a tool, for a browser. `base` is always https. */
export function workspaceToolUrl(base: string, toolId: string): string {
  return `${base}/#/tool/${encodeURIComponent(toolId)}`;
}
