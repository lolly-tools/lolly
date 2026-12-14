// SPDX-License-Identifier: MPL-2.0
/** Tool cards sent to Projects: by dragging them onto the tab, or from the selection's menu. */
import { announce } from '../a11y.ts';
import { t } from '../i18n.ts';
import { addToolSessions, createProjectsTabDrop, type ToolCard } from '../lib/projects-tab-drop.ts';

/** What the card shows: the tool as it opens, with the inputs a preconfigured card carries. */
async function cardOf(id: string, tool: { name: string; openQuery?: string }): Promise<ToolCard> {
  if (!tool.openQuery) return { id, name: tool.name };
  // Loaded here, on the drop: the engine stays off the path the gallery opens on.
  const [{ parseUrlState }, { getTool }] = await Promise.all([import('@lolly/engine'), import('../bridge/tool-loader.ts')]);
  const { manifest } = await getTool(id);
  return { id, name: tool.name, seed: parseUrlState(tool.openQuery, manifest).values };
}

/** `toolOf` answers only for a tool this shell can open; a view card or a tool that cannot run here has no session to save. */
export function galleryToProjects(host: object, toolOf: (ref: string) => { name: string; openQuery?: string } | undefined) {
  const add = async (refs: readonly string[], folderId: string | null = null): Promise<void> => {
    try {
      const cards: ToolCard[] = [];
      for (const ref of refs) { const tool = toolOf(ref); if (tool) cards.push(await cardOf(ref, tool)); }
      if (!cards.length) { announce(t('Nothing selected can be saved as a session')); return; }
      await addToolSessions(host, cards, folderId);
    } catch (err) {
      console.error('Add to Projects failed:', err);
      announce(t('Could not add to Projects'), { assertive: true });
    }
  };
  return { add, canAdd: (refs: Iterable<string>): boolean => [...refs].some((ref) => !!toolOf(ref)), target: createProjectsTabDrop((refs, folderId) => void add(refs, folderId)) };
}
