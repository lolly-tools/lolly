// SPDX-License-Identifier: MPL-2.0
/**
 * The picture over the artboard while a hand turns a posed figure (lib/pose-turn.ts).
 *
 * The tool's drawing stays on the canvas and stays the truth. This is a second picture laid
 * exactly over the first, on the stage and out of every export: the figure on the graphics
 * chip, and over that a copy of whatever the tool draws on top of its own picture, such as a
 * speech bubble or the words on a sign. While it shows, the tool's picture is held back with
 * `data-pose-held`, so a soft shadow is never drawn twice. When the finished picture is there,
 * the figure fades off over a moment, which reads as the figure becoming sharper.
 *
 * It also is the one element the keyboard can stand on: the drawing itself is replaced with
 * every change, and focus would be lost each time.
 */
import type { PoseFrame, PoseLook } from './pose-look.ts';
import { readPoseText } from './pose-model.ts';
import type { PoseCamera, PoseView } from './pose-view.ts';

type Viewer = typeof import('./pose-view.ts');
type Three = [number, number, number];

const SVG_NS = 'http://www.w3.org/2000/svg';
/** The parts a tool draws over its picture. */
const OVER = '[data-pose-words], [data-pose-plane]';
/** Frames slower than this, in milliseconds, one after the other, make the picture coarser while something moves. */
const SLOW = 30;

export interface PoseScreen {
  /** Stands over the artboard and takes the keyboard's focus. It takes no press. */
  readonly element: HTMLElement;
  /** The canvas was painted again. Null when there is no figure to turn. */
  follow(rig: SVGSVGElement | null, frame: PoseFrame | null): void;
  /** Whether this machine can draw the figure itself. Settles once. */
  able(): Promise<boolean>;
  /** Take the triangles a tool handed over. False when they are not usable. */
  take(text: string): boolean;
  /** The figure on the canvas is the one whose triangles are here. */
  ready(): boolean;
  /** Draw the figure at this look, now. `steady` when nothing is moving: draw at the full resolution. */
  show(look: PoseLook, steady: boolean): void;
  /** Give the canvas back to the tool's picture. `softly` when that picture is finished. */
  hide(softly: boolean): void;
  showing(): boolean;
  dispose(): void;
}

/** Where the drawing's own units are on the page: its box, and how the picture lies in that box. */
export function placeOf(rig: SVGSVGElement): { left: number; top: number; width: number; height: number; scale: number; x: number; y: number } | null {
  const box = rig.getBoundingClientRect();
  const [vx, vy, vw, vh] = (rig.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number) as [number, number, number, number];
  if (!(box.width > 0) || !(box.height > 0) || !(vw > 0) || !(vh > 0)) return null;
  const scale = Math.min(box.width / vw, box.height / vh);
  const align = /x(Min|Mid|Max)Y(Min|Mid|Max)/.exec(rig.getAttribute('preserveAspectRatio') ?? '');
  const share = (word: string | undefined): number => (word === 'Min' ? 0 : word === 'Max' ? 1 : 0.5);
  return {
    left: box.left, top: box.top, width: box.width, height: box.height, scale,
    x: (box.width - vw * scale) * share(align?.[1]) - vx * scale,
    y: (box.height - vh * scale) * share(align?.[2]) - vy * scale,
  };
}

/** A point of the figure's own space as the camera sees it, in the drawing's units. */
export function seen(cam: PoseCamera, eye: number, look: PoseLook, q: Three): [number, number] {
  const [x, y, z] = [q[0] - cam.at[0], q[1] - cam.at[1], q[2] - cam.at[2]];
  const along = (a: readonly number[]): number => x * a[0]! + y * a[1]! + z * a[2]!;
  const near = eye / Math.max(eye * 0.05, eye - along(cam.back));
  return [look.x + look.k * along(cam.right) * near, look.y - look.k * along(cam.up) * near];
}

/** The transform that lays flat artwork on a plane of the figure, or null when the plane is turned away. */
export function onPlane(cam: PoseCamera, eye: number, look: PoseLook, plane: readonly number[]): string | null {
  const o = plane.slice(0, 3) as Three;
  const [ox, oy] = seen(cam, eye, look, o);
  const [ax, ay] = seen(cam, eye, look, [o[0] + plane[3]!, o[1] + plane[4]!, o[2] + plane[5]!]);
  const [bx, by] = seen(cam, eye, look, [o[0] + plane[6]!, o[1] + plane[7]!, o[2] + plane[8]!]);
  const m = [ax - ox, ay - oy, bx - ox, by - oy, ox, oy];
  // The artwork is drawn x to the right and y down, so a plane seen from behind turns the other way.
  if (!m.every(Number.isFinite) || m[0]! * m[3]! - m[1]! * m[2]! <= 1e-6) return null;
  return `matrix(${m.map((v) => Number(v.toFixed(5))).join(' ')})`;
}

export function mountPoseScreen(stage: HTMLElement, canvas: HTMLElement, load: () => Promise<Viewer> = () => import('./pose-view.ts')): PoseScreen {
  const doc = stage.ownerDocument;
  const win = doc.defaultView!;
  const element = doc.createElement('div');
  element.className = 'pose-screen';
  element.hidden = true;
  element.tabIndex = 0;
  element.setAttribute('role', 'application');
  element.setAttribute('data-export-hide', '');
  element.setAttribute('data-live-hide', '');
  element.setAttribute('data-canvas-keys', 'off');
  // Straight after the artboard, so the keyboard comes to the figure before the buttons.
  (canvas.parentElement && canvas.parentElement !== stage ? canvas.parentElement : canvas).after(element);

  let rig: SVGSVGElement | null = null;
  let frame: PoseFrame | null = null;
  let viewer: Viewer | null = null;
  let view: PoseView | null = null;
  let probe: Promise<boolean> | null = null;
  let disposed = false;
  /** The model that is on the chip, and what the overlay needs to know of that model. */
  let held: { key: string; yaw: number; at: Three; eye: number; flip: boolean } | null = null;
  let on = false;
  let last: PoseLook | null = null;

  // ── the parts the tool draws over its picture ─────────────────────────────
  let copy: SVGSVGElement | null = null;
  let copied: Element | null = null;
  let flats: Array<{ el: SVGGElement; plane: number[] }> = [];
  let loose: SVGGElement | null = null;
  function copyOver(): void {
    if (copied === rig) return;
    copied = rig;
    copy?.remove();
    copy = null;
    flats = [];
    loose = null;
    const parts = [...(rig?.querySelectorAll<SVGGElement>(OVER) ?? [])].filter((el) => !el.parentElement?.closest(OVER));
    if (!rig || !parts.length) return;
    copy = doc.createElementNS(SVG_NS, 'svg');
    for (const name of ['viewBox', 'preserveAspectRatio', 'font-family']) {
      const value = rig.getAttribute(name);
      if (value !== null) copy.setAttribute(name, value);
    }
    copy.setAttribute('aria-hidden', 'true');
    for (const part of parts) {
      const twin = part.cloneNode(true) as SVGGElement;
      const plane = (part.getAttribute('data-pose-plane') ?? '').trim().split(/\s+/).map(Number);
      if (plane.length === 9 && plane.every(Number.isFinite)) {
        flats.push({ el: twin, plane });
        copy.append(twin);
      } else {
        if (!loose) {
          loose = doc.createElementNS(SVG_NS, 'g');
          copy.append(loose);
        }
        loose.append(twin);
      }
    }
    element.append(copy);
  }
  function placeOver(look: PoseLook): void {
    if (!copy || !frame || !held || !viewer) return;
    if (loose) {
      const f = look.k / frame.k;
      loose.setAttribute('transform', `translate(${look.x - frame.x * f} ${look.y - frame.y * f}) scale(${f})`);
    }
    if (!flats.length) return;
    const cam = viewer.poseCamera(held, { orbit: look.orbit - held.yaw, elevation: look.elevation });
    for (const { el, plane } of flats) {
      const m = onPlane(cam, held.eye, look, plane);
      el.style.visibility = m ? '' : 'hidden';
      if (m) el.setAttribute('transform', m);
    }
  }

  // ── drawing ───────────────────────────────────────────────────────────────
  let fine = 1;
  let slow = 0;
  let before = 0;
  function draw(look: PoseLook, steady: boolean, bare = false): boolean {
    const at = rig && placeOf(rig);
    if (!view || !held || !at) return false;
    const now = win.performance.now();
    if (steady) before = 0;
    else {
      // A frame that keeps coming late is drawn with fewer pixels until the hand is off.
      const took = before ? now - before : 0;
      slow = took > SLOW && took < 400 ? slow + 1 : Math.max(0, slow - 1);
      if (slow >= 6 && fine > 0.45) { fine = Math.max(0.45, fine * 0.75); slow = 0; }
      before = now;
    }
    const home = stage.getBoundingClientRect();
    element.style.transform = `translate(${at.left - home.left - stage.clientLeft}px, ${at.top - home.top - stage.clientTop}px)`;
    element.style.width = `${at.width}px`;
    element.style.height = `${at.height}px`;
    view.draw(
      { orbit: look.orbit - held.yaw, elevation: look.elevation, k: look.k * at.scale, x: look.x * at.scale + at.x, y: look.y * at.scale + at.y },
      at.width, at.height, (win.devicePixelRatio || 1) * (steady ? 1 : fine), bare,
    );
    return true;
  }

  function hide(softly: boolean): void {
    rig?.removeAttribute('data-pose-held');
    if (!on) return;
    on = false;
    fine = 1;
    slow = 0;
    // The finished picture has the shadow on the ground too, so only the figure fades.
    const soft = softly && !!last && draw(last, true, true);
    element.toggleAttribute('data-cut', !soft);
    element.removeAttribute('data-on');
  }

  return {
    element,
    follow(next, nextFrame) {
      if (rig && rig !== next) rig.removeAttribute('data-pose-held');
      rig = next;
      frame = nextFrame;
      if (element.hidden === !!rig) element.hidden = !rig;
      if (!rig) { on = false; element.toggleAttribute('data-cut', true); element.removeAttribute('data-on'); return; }
      if (on) rig.setAttribute('data-pose-held', '');
    },
    able() {
      probe ??= load().then((module) => {
        if (disposed) return false;
        viewer = module;
        view = module.mountPoseView(doc);
        if (view) element.prepend(view.canvas);
        return !!view;
      }).catch(() => false);
      return probe;
    },
    take(text) {
      if (!view || !viewer) return false;
      const read = readPoseText(text, win);
      const model = read && viewer.poseModelOf(read.model);
      if (!read || !model || !view.load(model)) { held = null; return false; }
      held = { key: read.key, yaw: read.yaw, at: model.at, eye: model.eye, flip: model.flip };
      return true;
    },
    ready: () => !!held && !!rig && held.key === rig.dataset.poseModel,
    show(look, steady) {
      if (!rig || !draw(look, steady)) return;
      last = look;
      copyOver();
      placeOver(look);
      rig.setAttribute('data-pose-held', '');
      if (on) return;
      on = true;
      element.removeAttribute('data-cut');
      element.setAttribute('data-on', '');
    },
    hide,
    showing: () => on,
    dispose() {
      if (disposed) return;
      disposed = true;
      hide(false);
      view?.dispose();
      view = null;
      element.remove();
    },
  };
}
