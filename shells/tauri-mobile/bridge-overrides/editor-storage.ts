// SPDX-License-Identifier: MPL-2.0
import type { WebStateAPI } from '../../web/src/bridge/state.ts';
import type { EditorWindows } from '../../web/src/lib/editor-windows.ts';

/** Hold the same per-slot lock across webviews, including the check before a
 * late preview write. Never resurrect a deleted session or undo a newer save. */
export function editorStorage(state: WebStateAPI, windows: Pick<EditorWindows, 'publish'>): WebStateAPI {
  const preview = new WeakMap<object, string>();
  async function commit(work: () => Promise<void>) {
    await work();
    windows.publish('projects');
  }
  function locked(slot: string, work: () => Promise<void>) {
    return navigator.locks?.request('lolly:editor-slot:' + slot, work) ?? work();
  }
  const { restore, _clearAll } = state;
  return {
    ...state,
    save(slot, data, picture) {
      return locked(slot, async () => {
        if (picture && preview.get(data) === slot) {
          preview.delete(data);
          if (JSON.stringify(await state.load(slot)) !== JSON.stringify(data)) return;
        }
        await commit(() => state.save(slot, data, picture));
        if (!picture) preview.set(data, slot);
      });
    },
    delete: slot => locked(slot, () => commit(() => state.delete(slot))),
    restore: restore && ((slot, ...rest) => locked(slot, () => commit(() => restore(slot, ...rest)))),
    _clearAll: _clearAll && (() => commit(_clearAll)),
  };
}
