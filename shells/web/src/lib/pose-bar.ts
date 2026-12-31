// SPDX-License-Identifier: MPL-2.0
/**
 * The buttons beside a figure that a hand can turn (lib/pose-turn.ts), and the dots that show
 * where the figure may be posed.
 *
 * Every gesture has a button here, because not everyone can drag or pinch. Nothing is loaded
 * and nothing is drawn until the canvas holds a figure that says how a page may turn the
 * figure (`data-pose-view`), so other tools pay for one observer and no more.
 */
import { t } from '../i18n.ts';
import { prefersReducedMotion } from './a11y-prefs.ts';
import type { PoseTurn, PoseTurnHost } from './pose-turn.ts';
import type { StageKit, StageKitGroup } from './stage-kit.ts';

export interface PoseStageHost extends Pick<PoseTurnHost, 'control' | 'vectorControl' | 'commit' | 'live' | 'say' | 'model' | 'stageZoomed'> {
  stage: HTMLElement;
  canvas: HTMLElement;
  /** The bar beside the picture, made when a figure first needs one. Null where the page draws no controls. */
  kit(): StageKit | null;
  /** The figure can be turned from now on, or no longer. */
  turns(turn: PoseTurn | null): void;
  /** A failed download of the viewer leaves the tool as it was. */
  failed(error: unknown): void;
}

const RIG = 'svg[data-pose-rig][data-pose-view]';
const ZOOM_STEP = 1.25;
/** The hint goes by itself, or with the first press. */
const HINT_MS = 7000;

const viewLabel = (id: string): string => ({
  front: () => t('Front'), 'three-quarter': () => t('Three-quarter'), side: () => t('Side'),
  back: () => t('Back'), high: () => t('From above'), low: () => t('From below'),
} as Record<string, () => string>)[id]?.() ?? id;

/** Wait for a figure, then let a hand turn that figure. Returns the way to stop. */
export function wirePoseStage(host: PoseStageHost): () => void {
  const { stage, canvas } = host;
  const win = canvas.ownerDocument.defaultView!;
  let stop: (() => void) | null = null;
  let gone = false;
  const seek = (): void => {
    if (gone || stop || !canvas.querySelector(RIG)) return;
    seen.disconnect();
    void Promise.all([import('./pose-turn.ts'), import('./pose-screen.ts')]).then(([{ mountPoseTurn }, { mountPoseScreen }]) => {
      if (!gone) stop = mount(host, mountPoseTurn, mountPoseScreen(stage, canvas));
    }).catch(host.failed);
  };
  const seen = new win.MutationObserver(seek);
  seen.observe(canvas, { childList: true });
  seek();
  return () => {
    gone = true;
    seen.disconnect();
    stop?.();
  };
}

function mount(host: PoseStageHost, mountPoseTurn: typeof import('./pose-turn.ts').mountPoseTurn, screen: import('./pose-screen.ts').PoseScreen): () => void {
  const { stage, canvas } = host;
  const doc = canvas.ownerDocument;
  const win = doc.defaultView!;
  const off = new win.AbortController();
  let turn: PoseTurn | null = null;
  let posing = false;
  let hinted = false;
  let hint = 0;
  let drawn = '';
  let dots: HTMLElement[] = [];

  screen.element.setAttribute('aria-label', t('3D figure: drag or press the arrow keys to turn, pinch, scroll or press plus and minus to size, double-tap or press 0 to reset.'));

  function say(text: string, ms = 0): void {
    win.clearTimeout(hint);
    host.kit()?.setStatus(text);
    hint = text && ms ? win.setTimeout(() => host.kit()?.setStatus(''), ms) : 0;
  }

  /** The bar is drawn again only when what it shows is different: this runs with every paint. */
  function bar(): void {
    const kit = host.kit();
    const state = turn?.state() ?? null;
    if (!kit) return;
    const parts = !!state && !!canvas.querySelector(`${RIG} [data-pose-joint]`);
    if (!parts) posing = false;
    const next = state ? JSON.stringify([state, parts, posing]) : '';
    if (next === drawn) { if (posing) place(); return; }
    const first = !drawn && !!next;
    drawn = next;
    canvas.toggleAttribute('data-pose-parts', posing);
    if (!state || !turn) { say(''); kit.setBar([]); clearDots(); return; }
    const hand = turn;
    const groups: StageKitGroup[] = [
      {
        id: 'pose-view', label: t('View'), collapse: 3,
        items: [{
          id: 'pose-views', label: t('View'), icon: 'camera', hidden: !state.views.length,
          menu: () => (hand.state()?.views ?? []).map((v) => ({ id: v.id, label: viewLabel(v.id), checked: v.id === hand.state()?.view, onPress: () => hand.view(v.id) })),
        }],
      },
      {
        id: 'pose-size', label: t('Zoom'), collapse: 1, icons: true, hidden: !state.sizes,
        items: [
          { id: 'pose-zoom-out', icon: 'zoomOut', label: t('Zoom out'), onPress: () => hand.zoom(1 / ZOOM_STEP) },
          { id: 'pose-zoom-in', icon: 'zoomIn', label: t('Zoom in'), onPress: () => hand.zoom(ZOOM_STEP) },
        ],
      },
      {
        id: 'pose-hand', label: t('Pose'), collapse: 2,
        items: [
          { id: 'pose-reset', icon: 'home', label: t('Reset'), disabled: state.rest, onPress: () => hand.reset() },
          {
            id: 'pose-parts', icon: 'user', label: t('Pose'), pressed: posing, hidden: !parts,
            title: t('Show where the head, arms and tail can be moved'),
            onPress: () => {
              posing = !posing;
              bar();
              say(posing ? t('Drag a dot to pose the figure.') : '', posing ? HINT_MS : 0);
            },
          },
        ],
      },
    ];
    kit.setBar(groups);
    kit.layout();
    if (posing) place(); else clearDots();
    if (first && !hinted) {
      hinted = true;
      say(win.matchMedia?.('(pointer: coarse)').matches ? t('Drag to turn. Pinch to zoom.') : t('Drag to turn. Scroll to zoom.'), HINT_MS);
    }
  }

  function clearDots(): void {
    for (const dot of dots) dot.remove();
    dots = [];
  }
  /** A dot stands in the middle of each part that can be dragged. The part itself takes the press. */
  function place(): void {
    const layer = host.kit()?.layer();
    if (!layer) return;
    const home = layer.getBoundingClientRect();
    const at = [...canvas.querySelectorAll(`${RIG} [data-pose-joint]`)].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
    while (dots.length > at.length) dots.pop()!.remove();
    while (dots.length < at.length) {
      const dot = doc.createElement('div');
      dot.className = 'pose-dot';
      layer.append(dot);
      dots.push(dot);
    }
    at.forEach((r, i) => { dots[i]!.style.transform = `translate(${r.left + r.width / 2 - home.left}px, ${r.top + r.height / 2 - home.top}px)`; });
  }

  turn = mountPoseTurn(canvas, {
    stage, screen, control: host.control, vectorControl: host.vectorControl, commit: host.commit,
    ...(host.live && { live: host.live }),
    say: host.say, model: host.model, stageZoomed: host.stageZoomed,
    posing: () => posing, calm: prefersReducedMotion, changed: bar,
  });
  host.turns(turn);
  bar();
  stage.addEventListener('pointerdown', (e) => { if (hint && canvas.contains(e.target as Node)) say(''); }, { capture: true, signal: off.signal });
  // The artboard moves with the stage and with the window, and the dots go along.
  const follow = (): void => { if (posing) place(); };
  canvas.addEventListener('canvas-resize', () => win.requestAnimationFrame(follow), { signal: off.signal });
  const sized = win.ResizeObserver ? new win.ResizeObserver(follow) : null;
  sized?.observe(stage);
  const moved = new win.MutationObserver(follow);
  if (canvas.parentElement) moved.observe(canvas.parentElement, { attributes: true, attributeFilter: ['style'] });
  moved.observe(canvas, { attributes: true, attributeFilter: ['style'] });

  return () => {
    win.clearTimeout(hint);
    off.abort();
    sized?.disconnect();
    moved.disconnect();
    clearDots();
    canvas.removeAttribute('data-pose-parts');
    host.turns(null);
    turn?.dispose();
    turn = null;
  };
}
