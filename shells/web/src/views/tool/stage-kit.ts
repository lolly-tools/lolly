// SPDX-License-Identifier: MPL-2.0
/**
 * The tool view's stage kit (lib/stage-kit.ts, plan 368 W1a): the one layer on the stage
 * where a tool's own controls are drawn at screen size, beside the picture.
 *
 * Made on first request, never before: a tool that asks for no controls costs nothing
 * and its stage is exactly as it was. Disposed with the mount; once the stage has left
 * the screen the kit hands it back its reserved band and tells the canvas to fit again.
 * Offered only where the stage navigation runs (`canvasStage`): a framed tool, a paged
 * document, a bare utility and the visitor page draw no stage chrome, and a studio there
 * draws no toolbar.
 */
import { t } from '../../i18n.ts';
import { holdUntilGone } from '../../lib/markup-leave.ts';
import { mountStageKit, type StageKit } from '../../lib/stage-kit.ts';
import { isPhoneLayout, onLayoutChange } from '../../lib/layout-posture.ts';
import type { CanvasCommitEl } from '../../lib/canvas-commit.ts';
import { showViewControls, type ViewVerbs } from '../../lib/view-controls.ts';
import { bindOp, type ToolViewCtx } from './context.ts';

/** The mounted kit, made now if this is the first request. Null where no stage chrome is drawn. */
export function stageKit(tview: ToolViewCtx): StageKit | null {
  if (tview.stageKitHandle) return tview.stageKitHandle;
  if (!tview.canvasStage || !tview.stageEl || !tview.canvasEl || tview.mountLifecycle.disposed) return null;
  const kit = mountStageKit(tview.stageEl, { canvas: tview.canvasEl, label: t('Canvas controls'), besideOnPhone: () => tview.poseTurn !== null });
  tview.stageKitHandle = kit;
  // The bar and the band it holds stay until the stage has left the screen, so the
  // picture that fades out is the one the person saw (lib/markup-leave.ts).
  const stage = tview.stageEl;
  tview.mountLifecycle.add('stage kit', () => {
    kit.dispose(holdUntilGone(stage));
    tview.stageKitHandle = null;
  });
  return kit;
}

/** Let the tool in this view ask for zoom, pan and location buttons (lib/view-controls.ts). */
export function offerViewControls(tview: ToolViewCtx): void {
  let latest: ViewVerbs | null = null;
  const sheet = {
    folded: () => tview.controlsSheet?.state() === 'peek',
    fold: (folded: boolean) => tview.controlsSheet?.setState(folded ? 'peek' : 'half'),
  };
  const draw = (): boolean => {
    const kit = latest && stageKit(tview);
    if (!kit || !latest) return false;
    showViewControls(kit, latest, { sheet: tview.controlsSheet && isPhoneLayout() ? sheet : null });
    return true;
  };
  (tview.contentEl as CanvasCommitEl).__lollyViewControls = (verbs) => { latest = verbs; return draw(); };
  // Only the phone layout has a panel to fold, and the grip can fold it too.
  tview.refreshViewControls = () => { draw(); };
  tview.mountLifecycle.add('view controls', onLayoutChange(() => { draw(); }));
}

export function stageKitOps(tview: ToolViewCtx) {
  return {
    get: bindOp(tview, stageKit),
  };
}
