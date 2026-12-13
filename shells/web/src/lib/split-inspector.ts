// SPDX-License-Identifier: MPL-2.0
import { currentLayout, onLayoutChange } from './layout-posture.ts';
import { mountSplitView, type SplitViewHandle } from './split-panes.ts';

/** Keep preview and details in the same modal across a fold or rotation. */
export function followSplitPane(dialog: HTMLDialogElement): () => void {
  let view: SplitViewHandle | undefined;
  const apply = (): void => {
    const state = currentLayout();
    const columns = state.layout === 'split' && state.posture !== 'tabletop';
    dialog.classList.toggle('is-split-pane', columns);
    if (columns) {
      view ??= mountSplitView({ id: 'assets', dividerParent: dialog });
    } else {
      view?.destroy();
      view = undefined;
    }
  };
  const off = onLayoutChange(apply);
  apply();
  return () => { off(); view?.destroy(); };
}
