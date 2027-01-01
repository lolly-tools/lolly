// SPDX-License-Identifier: MPL-2.0
/**
 * A hand on a posed figure: turn, move and size the figure on the canvas itself.
 *
 * A tool that draws a figure in three dimensions paints each picture with care, and on a phone
 * that takes seconds. So the tool also hands over the figure as triangles, and while a finger
 * is down, and until the careful picture is back, those are drawn over the artboard
 * (lib/pose-screen.ts), as fast as the screen shows them. What a gesture changed is saved
 * through the tool's own inputs, once, when the hand lets go: one step to undo.
 *
 * The gestures are 3D Studio's (lib/studio3d/gestures.ts), so one habit serves both:
 *  - one finger or a drag turns the figure, all the way round;
 *  - two fingers, a Shift-drag or a middle-button drag move the figure;
 *  - a pinch or a plain wheel sizes the figure, about the point under the fingers;
 *  - a double tap or double click goes back to the view the pose was set up with;
 *  - with the keyboard: arrows turn, plus and minus size, 0 or Home go back, Escape gives a drag up.
 * On a touch screen a finger may start beside the picture as well, because an artboard on a
 * phone is small. Ctrl or Cmd with the wheel still zooms the stage.
 *
 * What the drawing says of itself, on its root (docs/tool-hooks.md):
 *   data-pose-view    how the figure lies in the picture (lib/pose-look.ts)
 *   data-pose-orbit   "<turn input> <height input> sx sy"; a minus on a rate turns that way round
 *   data-pose-move    "<vector input>" with the fields scale, x and y
 *   data-pose-model   the key of the triangles, empty while the tool is still making them
 *   data-pose-draft   not the finished picture yet
 *   data-pose-rest    "orbit elevation scale x y", what a double tap goes back to
 *   data-pose-views   "front 0 8 side 90 8 ...", the views the buttons offer
 */
import type { InputValue } from '../../../../engine/src/inputs.ts';
import {
  apart, between, lookFor, moved, readFrame, readViews, sameHold, settled, shiftBetween, turned, turnRate, wheelZoomFactor, wrapTurn, zoomed,
  type NamedView, type PoseFrame, type PoseHold, type PoseLook, type PoseRange, type PoseRanges,
} from './pose-look.ts';
import { liveWriter, pick, type PoseLive } from './canvas-pose.ts';
import { placeOf, type PoseScreen } from './pose-screen.ts';

export interface PoseTurnHost {
  /** The stage the artboard stands on. */
  stage: HTMLElement;
  screen: PoseScreen;
  /** A number the person may change now, or null. */
  control(id: string): (PoseRange & { value: number }) | null;
  /** A group of numbers the person may change now, or null. */
  vectorControl(id: string): { value: Record<string, number>; fields: Record<string, PoseRange> } | null;
  /** Save what a hand did, as one step to undo. */
  commit(patch: Record<string, InputValue>): void;
  /** The person is posing the figure: a press on a joint or an eye belongs to lib/canvas-pose.ts. */
  posing(): boolean;
  /** Save while the hand is still down, all of it as one step: for a machine that cannot draw the figure itself. */
  live?: PoseLive;
  /** Tell the tool what this page can do and is doing: `poseView`, `turning`. */
  say(state: Record<string, boolean>): void;
  /** The triangles the tool has ready, as text. */
  model(): string;
  /** The person zoomed the stage in, so a finger beside the artboard moves the stage. */
  stageZoomed(): boolean;
  calm(): boolean;
  /** What the buttons show may have changed. */
  changed(): void;
}

export interface PoseTurnState {
  /** The views on offer, and the one on show. */
  views: NamedView[];
  view: string | null;
  sizes: boolean;
  /** The figure stands as the pose was set up. */
  rest: boolean;
}

export interface PoseTurn {
  /** Null when there is no figure on the canvas that a hand may turn. */
  state(): PoseTurnState | null;
  view(id: string): void;
  zoom(factor: number): void;
  reset(): void;
  /**
   * Stand aside while something reads the canvas: save what is waiting, put the tool's own
   * picture back and leave the canvas alone until the function this returns is called.
   */
  suspend(): () => void;
  dispose(): void;
}

/** How far a press travels before it is a drag, in CSS pixels: a finger rolls more than a mouse. */
const SLOP = { mouse: 3, touch: 7 } as const;
/** After a pinch the finger that stays down has to mean its next move. */
const SLOP_AFTER_PINCH = 16;
/** A second finger this soon after the first was on its way already: what the first one turned is taken back. */
const PINCH_SOON_MS = 220;
const DOUBLE_TAP_MS = 320;
const DOUBLE_TAP_PX = 28;
/** Wheel ticks, keys and buttons are saved together, this long after the last. */
const SAVE_PAUSE_MS = 400;
/** The figure turns on for a moment after a flick, and loses its speed over this time. */
const FLICK = { least: 0.25, most: 2.2, fade: 170 } as const;
const KEY_TURN = { small: 5, large: 15 } as const;
const KEY_ZOOM = 1.15;
/** Things on the stage that answer their own presses. */
const ANSWERS = 'button, a[href], input, select, textarea, label, [contenteditable], [role="slider"], [data-stage-gestures="own"], [data-pose-handle]';

interface Contact { x: number; y: number; at: number; moves: boolean; slop: number; mouse: boolean; carry: boolean }

/** Turn, move and size the figure `canvas` shows. Nothing happens on a canvas without one. */
export function mountPoseTurn(canvas: HTMLElement, host: PoseTurnHost): PoseTurn {
  const { stage, screen } = host;
  const doc = canvas.ownerDocument;
  const win = doc.defaultView!;
  const off = new win.AbortController();
  const now = (): number => win.performance.now();

  // ── the figure on the canvas ──────────────────────────────────────────────
  let rig: SVGSVGElement | null = null;
  let frame: PoseFrame | null = null;
  /** The key of the last model that was read, usable or not. */
  let asked = '';
  /** Whether this machine draws the figure itself; null until it is known. */
  let draws: boolean | null = null;
  function told(able: boolean): void {
    if (draws === able || off.signal.aborted) return;
    draws = able;
    host.say({ poseView: able });
  }

  interface Wires {
    orbit: string; elevation: string; figure: string; way: [number, number];
    ranges: PoseRanges; vector: Record<string, number>; hold: PoseHold;
  }
  /** What the person may change now, and the values as they stand. */
  function wires(): Wires | null {
    if (!rig || !frame) return null;
    const [orbit = '', elevation = '', sx, sy] = (rig.dataset.poseOrbit ?? '').trim().split(/\s+/);
    const figure = (rig.dataset.poseMove ?? '').trim();
    const turn = orbit ? host.control(orbit) : null;
    const height = elevation ? host.control(elevation) : null;
    const vector = figure ? host.vectorControl(figure) : null;
    const { scale, x, y } = vector?.fields ?? {};
    const ranges: PoseRanges = { ...(turn && { orbit: turn }), ...(height && { elevation: height }), ...(scale && { scale }), ...(x && { x }), ...(y && { y }) };
    if (!turn && !scale && !x) return null;
    const drawn = frame.hold;
    return {
      orbit, elevation, figure, ranges, vector: { ...vector?.value }, way: [Number(sx) < 0 ? -1 : 1, Number(sy) < 0 ? -1 : 1],
      hold: {
        orbit: turn?.value ?? drawn.orbit, elevation: height?.value ?? drawn.elevation,
        scale: vector?.value.scale || drawn.scale, x: vector?.value.x ?? drawn.x, y: vector?.value.y ?? drawn.y,
      },
    };
  }

  // ── what the hand has changed and the drawing does not show yet ───────────
  let hold: PoseHold | null = null;
  /** The hold is saved, and the tool is drawing. */
  let saved = 0;
  let first: PoseHold | null = null;
  let hands: Wires | null = null;
  /** The look on show follows the hold at once under a finger, and glides there after a press of a button. */
  let glides = false;
  let shown: PoseLook | null = null;
  let spin: { x: number; y: number } | null = null;
  let writer: ReturnType<typeof liveWriter> | null = null;
  let turning = false;
  let suspended = 0;
  let saveTimer = 0;
  let raf = 0;
  let before = 0;

  const contacts = new Map<number, Contact>();
  const target = (): PoseLook | null => frame && (hold ? lookFor(frame, hold) : frame);

  function begin(): boolean {
    if (hold && hands && !saved) return true;
    hands = wires();
    if (!hands) return false;
    // A second gesture before the first is drawn carries on from where the hand left the figure.
    hold ??= hands.hold;
    first = hands.hold;
    saved = 0;
    return true;
  }

  /** The tool rests its slow picture while a hand is on the figure, so the hand has the machine to itself. */
  function busyTool(next: boolean): void {
    if (next && draws === false && host.live && hands && !writer) writer = liveWriter(canvas, host.live, inputsOf(hands.hold, hands));
    if (turning === next || writer) return;
    turning = next;
    host.say({ turning: next });
  }

  /** The inputs a hold comes to, and only those that differ from `was` when it is given. */
  function inputsOf(next: PoseHold, h: Wires, was?: PoseHold): Record<string, InputValue> {
    const patch: Record<string, InputValue> = {};
    if (h.ranges.orbit && (!was || Math.abs(wrapTurn(next.orbit - was.orbit)) > 1e-4)) patch[h.orbit] = next.orbit;
    if (h.ranges.elevation && next.elevation !== was?.elevation) patch[h.elevation] = next.elevation;
    if (h.ranges.scale && (!was || next.scale !== was.scale || next.x !== was.x || next.y !== was.y)) {
      patch[h.figure] = { ...h.vector, scale: next.scale, x: next.x, y: next.y };
    }
    return patch;
  }

  function save(): void {
    if (saveTimer) win.clearTimeout(saveTimer);
    saveTimer = 0;
    spin = null;
    const h = hands;
    if (!hold || !h || saved) return;
    const next = settled(hold, h.ranges);
    const patch = inputsOf(next, h, h.hold);
    const wrote = writer;
    writer = null;
    hands = null;
    first = null;
    busyTool(false);
    if (wrote) { wrote.move(inputsOf(next, h)); wrote.end(true); }
    else if (!Object.keys(patch).length) { hold = null; update(); return; }
    else host.commit(patch);
    hold = next;
    saved = now();
    update();
    host.changed();
  }
  function saveSoon(): void {
    if (saveTimer) win.clearTimeout(saveTimer);
    saveTimer = win.setTimeout(() => { saveTimer = 0; save(); }, SAVE_PAUSE_MS);
  }

  /** Give up what the hand did since the press. */
  function cancel(): void {
    contacts.clear();
    spin = null;
    if (saveTimer) win.clearTimeout(saveTimer);
    saveTimer = 0;
    if (saved) return;
    writer?.end(false);
    writer = null;
    hold = null;
    hands = null;
    first = null;
    glides = true;
    stage.removeAttribute('data-pose-turning');
    busyTool(false);
    update();
  }

  // ── on the screen ─────────────────────────────────────────────────────────
  /** Without the triangles the tool's own picture is moved and sized as it is. */
  let nudged: SVGElement | null = null;
  function nudge(look: PoseLook | null): void {
    const figure = rig?.querySelector<SVGElement>('[data-pose-figure]') ?? null;
    if (nudged && nudged !== figure) nudged.style.transform = '';
    nudged = null;
    if (!figure || !frame) return;
    const move = look && shiftBetween(frame, look);
    if (!move || (Math.abs(move.scale - 1) < 1e-4 && Math.abs(move.x) < 0.01 && Math.abs(move.y) < 0.01)) { figure.style.transform = ''; return; }
    figure.style.transformOrigin = '0 0';
    figure.style.transform = `translate(${move.x}px, ${move.y}px) scale(${move.scale})`;
    nudged = figure;
  }

  /** The tool's own picture can take over: finished, and it shows what the hand left. */
  function finished(want: PoseLook): boolean {
    return !hold && !rig?.hasAttribute('data-pose-draft') && !(glides && !!shown && !host.calm() && apart(shown, want) > 0.5);
  }
  function done(softly: boolean): void {
    screen.hide(softly);
    nudge(null);
    shown = null;
    glides = false;
    before = 0;
  }
  function update(): void {
    const want = target();
    if (suspended || !rig || !want) done(false);
    else if (finished(want)) done(true);
    else schedule();
  }
  function schedule(): void {
    if (!raf) raf = win.requestAnimationFrame(tick);
  }
  function tick(at: number): void {
    raf = 0;
    const step = Math.min(64, before ? at - before : 16);
    before = at;
    if (spin && hold && hands) {
      hold = turned(hold, spin.x * step, spin.y * step, hands.ranges);
      const left = Math.exp(-step / FLICK.fade);
      spin = { x: spin.x * left, y: spin.y * left };
      if (Math.hypot(spin.x, spin.y) < 0.012) save();
    }
    const want = target();
    if (suspended || !rig || !want) return;
    if (finished(want)) { done(true); return; }
    const glide = glides && !!shown && !host.calm() && apart(shown, want) > 0.4;
    const { orbit, elevation, k, x, y } = want;
    const look: PoseLook = glide ? between(shown!, want, 1 - Math.exp(-step / 75)) : { orbit, elevation, k, x, y };
    shown = look;
    const moves = glide || spin !== null || contacts.size > 0;
    if (screen.ready()) {
      nudge(null);
      screen.show(look, !moves);
    } else {
      screen.hide(false);
      nudge(hold || glide ? look : null);
    }
    if (glide || spin) schedule();
    else before = 0;
  }

  /** The canvas was painted. */
  function follow(): void {
    const next = canvas.querySelector<SVGSVGElement>('svg[data-pose-rig][data-pose-orbit][data-pose-view]');
    const [had, was] = [rig, frame];
    const nextFrame = next && readFrame(next);
    rig = nextFrame ? next : null;
    frame = nextFrame;
    screen.follow(rig, frame);
    if (!rig || !frame) {
      if (had) { if (!saved) save(); hold = null; hands = null; first = null; saved = 0; contacts.clear(); spin = null; done(false); busyTool(false); host.changed(); }
      return;
    }
    if (hold && saved && !contacts.size && !spin && !saveTimer) {
      // The drawing has what was saved, or it is finished and says otherwise: either way it is the truth now.
      if (sameHold(frame.hold, hold) || !rig.hasAttribute('data-pose-draft')) { hold = null; saved = 0; }
    } else if (!hold && !shown && was && screen.ready() && rig.hasAttribute('data-pose-draft') && apart(was, frame) > 0.5) {
      // A slider, a menu or Undo moved the camera: go there from where the figure was.
      shown = was;
      glides = true;
    }
    if (!had) void screen.able().then(told);
    host.changed();
    read();
    update();
  }
  /** Take the triangles when the tool has new ones. */
  function read(): void {
    const key = rig?.dataset.poseModel ?? '';
    if (!key || key === asked || screen.ready()) return;
    void screen.able().then((able) => {
      if (!able || off.signal.aborted || rig?.dataset.poseModel !== key || asked === key) return;
      asked = key;
      if (!screen.take(host.model())) told(false);
      update();
    });
  }

  // ── fingers and the mouse ─────────────────────────────────────────────────
  let pinch: { x: number; y: number; apart: number } | null = null;
  let lastTap: { x: number; y: number; at: number } | null = null;
  let speed: Array<{ x: number; y: number; at: number }> = [];
  /** A captured pointer sends its click to the canvas after a drag. */
  let dragged = false;

  const pair = (): { x: number; y: number; apart: number } => {
    const [a, b] = [...contacts.values()] as [Contact, Contact];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  /** A point of the page in the drawing's own units, and how many of those a page pixel is. */
  function inPicture(x: number, y: number): { x: number; y: number; unit: number } | null {
    const at = rig && placeOf(rig);
    return at ? { x: (x - at.left - at.x) / at.scale, y: (y - at.top - at.y) / at.scale, unit: 1 / at.scale } : null;
  }

  /** Whether a press that starts here is meant for the figure. */
  function mine(e: Event, touch: boolean): boolean {
    const el = e.target as Element | null;
    if (!rig || suspended || e.defaultPrevented || !el?.closest || el.closest(ANSWERS)) return false;
    if (canvas.contains(el)) return true;
    return touch && !host.stageZoomed() && (el === stage || el === canvas.parentElement);
  }

  function down(e: PointerEvent): void {
    const touch = e.pointerType !== 'mouse';
    if (!contacts.size) dragged = false;
    if (rig && host.posing() && canvas.contains(e.target as Node) && !contacts.size && pick(rig, e)) { if (hold && !saved) save(); return; }
    if (!mine(e, touch) || (!touch && e.button !== 0 && e.button !== 1)) return;
    if (contacts.size >= 2) { e.preventDefault(); e.stopPropagation(); return; }
    // A press stops a figure that is still turning on, or gliding, under the finger.
    if (spin) { spin = null; save(); }
    if (saveTimer) save();
    if (!wires()) return;
    contacts.set(e.pointerId, {
      x: e.clientX, y: e.clientY, at: now(), moves: false,
      slop: touch ? SLOP.touch : SLOP.mouse, mouse: !touch, carry: e.shiftKey || e.button === 1,
    });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer has gone already */ }
    if (contacts.size === 2) startPinch();
    speed = [];
    // A quiet focus: the arrow keys follow a press, and no ring is drawn for a mouse.
    screen.element.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    e.preventDefault();
    e.stopPropagation();
  }

  function startPinch(): void {
    const early = [...contacts.values()][0]!;
    if (hold && first && now() - early.at < PINCH_SOON_MS && !saved) hold = first;
    lastTap = null;
    dragged = true;
    if (!begin()) return;
    glides = false;
    for (const c of contacts.values()) c.moves = true;
    pinch = pair();
    busyTool(true);
    update();
  }

  function move(e: PointerEvent): void {
    const c = contacts.get(e.pointerId);
    if (!c) return;
    let dx = e.clientX - c.x, dy = e.clientY - c.y;
    if (!c.moves) {
      // Keep the press as the origin until the hand leaves the tap radius.
      // A busy browser can deliver the whole swipe in this first move.
      const distance = Math.hypot(dx, dy);
      if (distance <= c.slop) return;
      const beyond = 1 - c.slop / distance;
      dx *= beyond;
      dy *= beyond;
      c.moves = true;
      dragged = true;
      lastTap = null;
      if (!begin()) { contacts.clear(); return; }
      glides = false;
      busyTool(true);
      stage.toggleAttribute('data-pose-turning', true);
    }
    [c.x, c.y] = [e.clientX, e.clientY];
    if (!hold || !hands || !frame || !rig) return;
    if (contacts.size === 2 && pinch) {
      const next = pair();
      const at = inPicture(next.x, next.y);
      if (at) {
        hold = moved(hold, (next.x - pinch.x) * at.unit, (next.y - pinch.y) * at.unit, frame, hands.ranges);
        hold = zoomed(hold, next.apart / pinch.apart, frame, hands.ranges, at);
      }
      pinch = next;
    } else if (c.carry) {
      const at = inPicture(e.clientX, e.clientY);
      if (at) hold = moved(hold, dx * at.unit, dy * at.unit, frame, hands.ranges);
    } else {
      const box = rig.getBoundingClientRect();
      const rate = turnRate(Math.min(box.width, box.height));
      hold = turned(hold, dx * rate * hands.way[0], dy * rate * 0.7 * hands.way[1], hands.ranges);
      speed.push({ x: dx * rate * hands.way[0], y: dy * rate * 0.7 * hands.way[1], at: now() });
      if (speed.length > 12) speed.shift();
    }
    writer?.move(inputsOf(settled(hold, hands.ranges), hands));
    schedule();
  }

  function up(e: PointerEvent): void {
    const c = contacts.get(e.pointerId);
    if (!c) return;
    contacts.delete(e.pointerId);
    try { if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); } catch { /* gone */ }
    if (contacts.size) {
      const [left] = [...contacts.values()] as [Contact];
      left.moves = false;
      left.slop = SLOP_AFTER_PINCH;
      pinch = null;
      speed = [];
      return;
    }
    pinch = null;
    stage.removeAttribute('data-pose-turning');
    if (hold && hands && !saved) { letGo(e.type === 'pointerup' && !c.carry && c.moves); return; }
    if (e.type === 'pointerup' && !dragged) tap(e);
  }

  /** The hand is off. A flick keeps the figure turning for a moment. */
  function letGo(flick: boolean): void {
    const recent = speed.filter((s) => now() - s.at < 70);
    speed = [];
    const span = recent.length > 1 ? Math.max(16, now() - recent[0]!.at) : 0;
    if (flick && span && screen.ready() && !host.calm()) {
      const v = { x: recent.reduce((n, s) => n + s.x, 0) / span, y: recent.reduce((n, s) => n + s.y, 0) / span };
      const fast = Math.hypot(v.x, v.y);
      if (fast > FLICK.least) {
        const cap = Math.min(1, FLICK.most / fast) * 0.8;
        spin = { x: v.x * cap, y: v.y * cap * 0.6 };
        schedule();
        return;
      }
    }
    save();
  }

  function tap(e: PointerEvent): void {
    const at = now();
    const twice = lastTap && at - lastTap.at < DOUBLE_TAP_MS && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < DOUBLE_TAP_PX;
    lastTap = twice ? null : { x: e.clientX, y: e.clientY, at };
    if (twice) reset();
  }

  function click(e: MouseEvent): void {
    if (!dragged || !e.detail) return;
    dragged = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function wheel(e: WheelEvent): void {
    if (e.ctrlKey || e.metaKey || !e.deltaY || !mine(e, false)) return;
    const at = inPicture(e.clientX, e.clientY);
    if (!at || !begin() || !hands?.ranges.scale || !frame || !hold) return;
    e.preventDefault();
    e.stopPropagation();
    glides = true;
    shown ??= frame;
    hold = zoomed(hold, wheelZoomFactor(e.deltaY, e.deltaMode), frame, hands.ranges, at);
    busyTool(true);
    saveSoon();
    schedule();
  }

  // ── buttons and keys ──────────────────────────────────────────────────────
  /** Change the hold in one step and glide there. */
  function go(change: (h: PoseHold, w: Wires, f: PoseFrame) => PoseHold): void {
    if (suspended || !frame || !begin() || !hands || !hold) return;
    spin = null;
    glides = true;
    shown ??= frame;
    hold = change(hold, hands, frame);
    busyTool(true);
    saveSoon();
    schedule();
    host.changed();
  }
  function restOf(): PoseHold | null {
    const n = (rig?.dataset.poseRest ?? '').trim().split(/\s+/).map(Number);
    return n.length === 5 && n.every(Number.isFinite) && n[2]! > 0 ? { orbit: n[0]!, elevation: n[1]!, scale: n[2]!, x: n[3]!, y: n[4]! } : null;
  }
  function reset(): void {
    const rest = restOf();
    if (!rest) return;
    go((h, w) => ({
      orbit: w.ranges.orbit ? rest.orbit : h.orbit, elevation: w.ranges.elevation ? rest.elevation : h.elevation,
      scale: w.ranges.scale ? rest.scale : h.scale, x: w.ranges.x ? rest.x : h.x, y: w.ranges.y ? rest.y : h.y,
    }));
  }
  const turn = (across: number, upward: number): void => go((h, w) => turned(h, across * w.way[0], upward * w.way[1], w.ranges));
  const size = (factor: number): void => go((h, w, f) => zoomed(h, factor, f, w.ranges));

  function key(e: KeyboardEvent): void {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      if (!contacts.size && !spin && !saveTimer) return;
      cancel();
    } else {
      const by = e.shiftKey ? KEY_TURN.large : KEY_TURN.small;
      const act: Record<string, () => void> = {
        ArrowLeft: () => turn(-by, 0), ArrowRight: () => turn(by, 0), ArrowUp: () => turn(0, -by), ArrowDown: () => turn(0, by),
        '+': () => size(KEY_ZOOM), '=': () => size(KEY_ZOOM), '-': () => size(1 / KEY_ZOOM), _: () => size(1 / KEY_ZOOM), 0: reset, Home: reset,
      };
      const run = act[e.key];
      if (!run || !rig) return;
      run();
    }
    e.preventDefault();
    e.stopPropagation();
  }

  // The stage hears a press before anything on the canvas does, and before its own pan and pinch.
  const on = { signal: off.signal, capture: true } as const;
  stage.addEventListener('pointerdown', down, on);
  stage.addEventListener('pointermove', move, on);
  stage.addEventListener('pointerup', up, on);
  stage.addEventListener('pointercancel', up, on);
  stage.addEventListener('lostpointercapture', (e) => { if (contacts.has(e.pointerId) && !canvas.hasPointerCapture(e.pointerId)) up(e); }, on);
  stage.addEventListener('click', click, on);
  stage.addEventListener('wheel', wheel, { ...on, passive: false });
  screen.element.addEventListener('keydown', key, { signal: off.signal });
  win.addEventListener('keydown', (e) => { if (e.key === 'Escape' && contacts.size) { cancel(); e.preventDefault(); e.stopPropagation(); } }, on);
  win.addEventListener('blur', () => { contacts.clear(); stage.removeAttribute('data-pose-turning'); if (!saved) save(); }, { signal: off.signal });
  // Waiting ticks and keys are saved as soon as the person turns to something else.
  doc.addEventListener('pointerdown', (e) => { if (saveTimer && !canvas.contains(e.target as Node)) save(); }, on);

  const seen = new win.MutationObserver(follow);
  seen.observe(canvas, { childList: true });
  follow();

  return {
    state() {
      const w = wires();
      if (!rig || !w?.ranges.orbit) return null;
      const at = hold ?? w.hold;
      const rest = restOf();
      const views = readViews(rig);
      return {
        views, sizes: !!w.ranges.scale, rest: !!rest && sameHold(at, rest),
        view: views.find((v) => Math.abs(wrapTurn(v.orbit - at.orbit)) < 0.6 && Math.abs(v.elevation - at.elevation) < 0.6)?.id ?? null,
      };
    },
    view(id) {
      const view = (rig ? readViews(rig) : []).find((v) => v.id === id);
      if (view) go((h) => ({ ...h, orbit: view.orbit, elevation: view.elevation }));
    },
    zoom: size,
    reset,
    suspend() {
      contacts.clear();
      if (!saved) save();
      suspended++;
      update();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        suspended--;
        if (!off.signal.aborted) follow();
      };
    },
    dispose() {
      if (off.signal.aborted) return;
      if (!saved && hold) save();
      seen.disconnect();
      off.abort();
      if (raf) win.cancelAnimationFrame(raf);
      if (saveTimer) win.clearTimeout(saveTimer);
      saveTimer = 0;
      nudge(null);
      stage.removeAttribute('data-pose-turning');
      screen.dispose();
    },
  };
}
