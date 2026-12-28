// SPDX-License-Identifier: MPL-2.0
import type { WebStateAPI } from '../bridge/state.ts';
import { isHiddenSlot } from '../lib/batch-slots.ts';
import { editorWindows } from '../lib/editor-windows.ts';
import type { PickerSession, PickerTool } from './picker-cards.ts';
import { isEmbeddable } from './picker-formats.ts';

export function pickerSessions(list: Awaited<ReturnType<WebStateAPI['list']>>, toolById: ReadonlyMap<string, PickerTool>, collect: boolean, needsSvg: boolean): PickerSession[] {
  return (list ?? [])
    .filter(e => e.slot && !e.slot.startsWith('__batch__:') && !e.slot.startsWith('__learning__:') && !isHiddenSlot(e.slot)) // single-tool, not trashed
    // Collect mode files the SESSION itself (kept editable), so any single-tool
    // session whose tool still ships qualifies - it needn't render to an image.
    .filter(e => e.toolId && (collect ? toolById.has(e.toolId) : isEmbeddable(toolById.get(e.toolId), needsSvg)))
    .map(e => {
      const t = toolById.get(e.toolId);
      return {
        slot: e.slot, toolId: e.toolId, label: e.label,
        toolName: t?.name ?? e.toolId, toolIcon: t?.icon ?? null,
        thumb: e.thumb ?? null, preview: e.preview ?? null, updatedAt: e.updatedAt,
      };
    })
    .sort((a, b) => String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
}

// Let the first read choose a tab once. A peer refresh must wait for that
// read and the updated folder tree, and leave the person's current tab alone.
export function loadPickerLibrary(
  signal: AbortSignal, foldersReady: Promise<void>, loadFolders: () => Promise<void>,
  loadUploads: (first: boolean) => Promise<void>, loadSessions: () => Promise<void>, redraw: () => void,
): void {
  if (signal.aborted) return;
  const initial = Promise.all([foldersReady, loadUploads(true), loadSessions()]);
  const stop = editorWindows?.watch(async () => {
    await initial;
    if (signal.aborted) return;
    await loadFolders();
    if (signal.aborted) return;
    await Promise.all([loadUploads(false), loadSessions()]);
    if (!signal.aborted) redraw();
  });
  if (stop) signal.addEventListener('abort', stop, { once: true });
}
