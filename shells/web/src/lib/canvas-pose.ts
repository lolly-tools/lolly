// SPDX-License-Identifier: MPL-2.0
/** Drag an SVG joint, pupils, 3D orbit camera, or Shift-drag character position. */
import { matchesShowIf, type InputModelItem, type InputValue, type ShowIf } from '../../../../engine/src/inputs.ts';

export function sliderBounds(input: InputModelItem, values: Record<string, InputValue>) {
  type Range = { when?: ShowIf; min?: number; max?: number; step?: number };
  const ranges = (input as { rangeWhen?: Range[] }).rangeWhen;
  const rule = Array.isArray(ranges) ? ranges.find((r) => matchesShowIf(r.when, values)) : undefined;
  return {
    min: rule?.min ?? input.min ?? 0,
    max: rule?.max ?? input.max ?? 100,
    step: rule?.step ?? input.step ?? 1,
  };
}

interface Slider {
  value: number;
  min: number;
  max: number;
  step: number;
}
interface VectorRange {
  min: number;
  max: number;
  step: number;
}
interface VectorControl {
  value: Record<string, number>;
  fields: Record<string, VectorRange>;
}
interface Host {
  control(id: string): Slider | null;
  vectorControl?(id: string): VectorControl | null;
  commit(patch: Record<string, InputValue>): void;
  /** For a rig marked `data-pose-live`: write values while the pointer is down, as one undo step. */
  live?: PoseLive;
}
/** Writes values while a pointer is down; everything from `begin` to `end` is one undo step. */
export interface PoseLive { begin(): void; write(patch: Record<string, InputValue>): void; end(): void }
function limit(start: Slider, delta: number) {
  const { value, min, max, step } = start;
  const rounded = min + Math.round((value + delta - min) / step) * step;
  return Math.max(min, Math.min(max, Number(rounded.toFixed(8))));
}
function styleTarget(el: Element | null | undefined, fallback: SVGSVGElement): SVGElement | HTMLElement {
  const win = fallback.ownerDocument.defaultView;
  if (el && win && (el instanceof win.SVGElement || el instanceof win.HTMLElement)) return el;
  return fallback;
}
function wrapOrbit(value: number, step: number): number {
  const wrapped = ((((value + 180) % 360) + 360) % 360) - 180;
  const snapped = Math.round(wrapped / step) * step;
  if (snapped > 180) return Number((snapped - 360).toFixed(8));
  if (snapped < -180) return Number((snapped + 360).toFixed(8));
  return Number(snapped.toFixed(8));
}

function showReadout(canvas: HTMLElement, text: string): HTMLElement {
  const doc = canvas.ownerDocument;
  const el = doc.createElement('div');
  el.className = 'pose-drag-readout';
  el.textContent = text;
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText =
    'position:fixed;z-index:9999;pointer-events:none;padding:4px 9px;border-radius:999px;' +
    'background:rgba(12,50,44,0.88);color:#f5fffb;font:600 12px/1.2 system-ui,sans-serif;' +
    'letter-spacing:0.01em;box-shadow:0 2px 10px rgba(0,0,0,0.22);white-space:nowrap;';
  doc.body.appendChild(el);
  return el;
}
function moveReadout(el: HTMLElement, clientX: number, clientY: number, text: string): void {
  el.textContent = text;
  el.style.left = `${Math.round(clientX + 14)}px`;
  el.style.top = `${Math.round(clientY - 30)}px`;
}

/** How long a drag waits for a picture before it writes the next value anyway. */
const LIVE_WAIT = 240;

/**
 * Feed a drag to a rig that redraws itself: one value at a time, the next one when the
 * canvas has painted the last, so a slow picture never builds up a queue behind the hand.
 */
export function liveWriter(canvas: HTMLElement, live: PoseLive, start: Record<string, InputValue>) {
  const view = canvas.ownerDocument.defaultView!;
  const same = (a: Record<string, InputValue>, b: Record<string, InputValue>) => JSON.stringify(a) === JSON.stringify(b);
  let sent = start;
  let want = start;
  let waiting = false;
  let done = false;
  const write = () => {
    sent = want;
    live.write(sent);
  };
  const pump = () => {
    if (waiting || done || same(want, sent)) return;
    const rig = canvas.querySelector('svg[data-pose-rig]');
    const from = view.performance.now();
    waiting = true;
    write();
    const look = () => {
      if (canvas.querySelector('svg[data-pose-rig]') === rig && view.performance.now() - from < LIVE_WAIT) {
        view.requestAnimationFrame(look);
        return;
      }
      waiting = false;
      pump();
    };
    view.requestAnimationFrame(look);
  };
  live.begin();
  return {
    move(patch: Record<string, InputValue>) {
      want = patch;
      pump();
    },
    /** Finish on the last value, or on the first one when the drag was given up. */
    end(keep: boolean) {
      if (done) return;
      done = true;
      want = keep ? want : start;
      if (!same(want, sent)) write();
      live.end();
    },
  };
}

/** Nearby eye wins over the much larger head. Distances are in screen pixels. */
export function pick(rig: SVGSVGElement, event: PointerEvent | MouseEvent) {
  let best = 'pointerType' in event && event.pointerType !== 'mouse' ? 12 : 6;
  let eye: SVGGElement | undefined;
  for (const item of rig.querySelectorAll<SVGGElement>('g[data-pose-gaze]')) {
    const r = item.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const distance = Math.hypot(
      Math.max(r.left - event.clientX, 0, event.clientX - r.right),
      Math.max(r.top - event.clientY, 0, event.clientY - r.bottom),
    );
    if (distance <= best) {
      best = distance;
      eye = item;
    }
  }
  return eye ?? (event.target as Element).closest<SVGGElement>('g[data-pose-joint]');
}

function sameVector(a: Record<string, number>, b: Record<string, number>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if (a[k] !== b[k]) return false;
  return true;
}

export function wirePose(canvas: HTMLElement, host: Host) {
  let cancel: (() => void) | undefined;
  let prevCursor = '';
  let cursorOwned = false;
  // A captured pointer can send a synthetic click to the stage background after release.
  let dragged = false;

  const setCursor = (value: string) => {
    if (!cursorOwned) {
      prevCursor = canvas.style.cursor;
      cursorOwned = true;
    }
    canvas.style.cursor = value;
  };
  const resetCursor = () => {
    if (!cursorOwned) return;
    canvas.style.cursor = prevCursor;
    cursorOwned = false;
  };

  function hover(e: PointerEvent) {
    if (cancel) return;
    const rig = (e.target as Element)?.closest<SVGSVGElement>('svg[data-pose-rig]');
    if (!rig) {
      resetCursor();
      return;
    }
    if (e.shiftKey && rig.hasAttribute('data-pose-move')) {
      const id = rig.dataset.poseMove!.trim();
      if (host.vectorControl?.(id)) {
        setCursor('move');
        return;
      }
    }
    // In 3D a drag turns the figure, unless the person asked to pose the figure.
    const target = rig.hasAttribute('data-pose-view') && !canvas.hasAttribute('data-pose-parts') ? null : pick(rig, e);
    if (target) {
      const gaze = target.hasAttribute('data-pose-gaze');
      const id = (target.dataset.poseGaze ?? target.dataset.poseJoint ?? '').trim().split(/\s+/)[0];
      if (id && host.control(id)) {
        setCursor(gaze ? 'move' : 'grab');
        return;
      }
    }
    if (rig.hasAttribute('data-pose-orbit')) {
      const parts = rig.dataset.poseOrbit!.trim().split(/\s+/);
      if (parts[0] && parts[1] && host.control(parts[0]) && host.control(parts[1])) {
        setCursor('grab');
        return;
      }
    }
    resetCursor();
  }

  function click(e: MouseEvent) {
    if (!dragged || !e.detail) return;
    dragged = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function startPan(e: PointerEvent, rig: SVGSVGElement): boolean {
    const id = (rig.dataset.poseMove ?? '').trim();
    const vec = id ? host.vectorControl?.(id) ?? null : null;
    if (!vec?.fields.x || !vec.fields.y) return false;
    const rect = rig.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const startVal = { ...vec.value };
    const startX = Number(startVal.x ?? 0);
    const startY = Number(startVal.y ?? 0);
    const previewEl = styleTarget(rig.querySelector('image')?.parentElement, rig);
    const origStyle = previewEl.style.transform;
    const view = canvas.ownerDocument.defaultView!;
    const events = new view.AbortController();
    let readout: HTMLElement | null = null;
    let moved = false;
    let nextVal = { ...startVal };
    const snap = (raw: number, f: VectorRange) => {
      const s = f.step > 0 ? f.step : 1;
      const r = f.min + Math.round((raw - f.min) / s) * s;
      return Math.max(f.min, Math.min(f.max, Number(r.toFixed(8))));
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      if (!moved) {
        moved = true;
        dragged = true;
        setCursor('grabbing');
        readout = showReadout(canvas, '');
      }
      const dxPct = ((ev.clientX - e.clientX) / rect.width) * 100;
      const dyPct = ((ev.clientY - e.clientY) / rect.height) * 100;
      const nx = snap(startX + dxPct, vec.fields.x!);
      const ny = snap(startY + dyPct, vec.fields.y!);
      nextVal = { ...startVal, x: nx, y: ny };
      const px = ((nx - startX) / 100) * rect.width;
      const py = ((ny - startY) / 100) * rect.height;
      previewEl.style.transform = `${origStyle ? origStyle + ' ' : ''}translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      if (readout) {
        const sx = nx > 0 ? `+${nx}` : `${nx}`;
        const sy = ny > 0 ? `+${ny}` : `${ny}`;
        moveReadout(readout, ev.clientX, ev.clientY, `X ${sx}%  Y ${sy}%`);
      }
    };
    const end = () => {
      events.abort();
      cancel = undefined;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      previewEl.style.transform = origStyle;
      readout?.remove();
      readout = null;
      resetCursor();
    };
    const stop = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) end();
    };
    const opts = { signal: events.signal };
    canvas.setPointerCapture(e.pointerId);
    cancel = end;
    canvas.addEventListener('pointermove', move, opts);
    canvas.addEventListener('pointercancel', stop, opts);
    canvas.addEventListener('lostpointercapture', stop, opts);
    view.addEventListener('blur', () => end(), opts);
    view.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key === 'Escape') end();
      },
      opts,
    );
    canvas.addEventListener(
      'pointerup',
      (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        move(ev);
        end();
        if (!moved || !canvas.contains(rig)) return;
        const live = host.vectorControl?.(id);
        if (!live || !sameVector(live.value, startVal)) return;
        if (nextVal.x === startX && nextVal.y === startY) return;
        host.commit({ [id]: nextVal });
      },
      opts,
    );
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  function startOrbit(e: PointerEvent, rig: SVGSVGElement): boolean {
    const parts = (rig.dataset.poseOrbit ?? '').trim().split(/\s+/);
    const orbitId = parts[0];
    const elevId = parts[1];
    const sx = Number(parts[2] ?? 0.45);
    const sy = Number(parts[3] ?? 0.35);
    // A mirrored rig turns the other way under the same hand, so a rate may be negative.
    if (!orbitId || !elevId || !Number.isFinite(sx) || !sx || !Number.isFinite(sy) || !sy) return false;
    const first = host.control(orbitId);
    const second = host.control(elevId);
    if (!first || !second || !(first.step > 0) || !(second.step > 0)) return false;
    const live = rig.hasAttribute('data-pose-live') && host.live ? host.live : null;
    let writer: ReturnType<typeof liveWriter> | null = null;
    const imgEl = styleTarget(rig.querySelector('image'), rig);
    const origTransform = imgEl.style.transform;
    const origOrigin = imgEl.style.transformOrigin;
    const view = canvas.ownerDocument.defaultView!;
    const events = new view.AbortController();
    let readout: HTMLElement | null = null;
    let moved = false;
    let nextOrbit = first.value;
    let nextElev = second.value;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      if (!moved) {
        moved = true;
        dragged = true;
        setCursor('grabbing');
        readout = showReadout(canvas, '');
        if (live) writer = liveWriter(canvas, live, { [orbitId]: first.value, [elevId]: second.value });
      }
      const dx = ev.clientX - e.clientX;
      const dy = ev.clientY - e.clientY;
      nextOrbit = wrapOrbit(first.value + dx * sx, first.step);
      nextElev = limit(second, dy * sy);
      if (writer) {
        writer.move({ [orbitId]: nextOrbit, [elevId]: nextElev });
      } else {
        const previewYaw = Math.max(-45, Math.min(45, (dx * sx) * 0.6));
        const previewPitch = Math.max(-25, Math.min(25, ((nextElev - second.value)) * 0.6));
        imgEl.style.transformOrigin = '50% 50%';
        imgEl.style.transform = `perspective(900px) rotateY(${previewYaw.toFixed(1)}deg) rotateX(${(-previewPitch).toFixed(1)}deg)`;
      }
      if (readout) {
        moveReadout(readout, ev.clientX, ev.clientY, `Turn ${nextOrbit}\u00b0  Height ${nextElev}\u00b0`);
      }
    };
    const end = (keep = false) => {
      events.abort();
      cancel = undefined;
      writer?.end(keep);
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      imgEl.style.transform = origTransform;
      imgEl.style.transformOrigin = origOrigin;
      readout?.remove();
      readout = null;
      resetCursor();
    };
    const stop = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) end();
    };
    const opts = { signal: events.signal };
    canvas.setPointerCapture(e.pointerId);
    cancel = end;
    canvas.addEventListener('pointermove', move, opts);
    canvas.addEventListener('pointercancel', stop, opts);
    canvas.addEventListener('lostpointercapture', stop, opts);
    view.addEventListener('blur', () => end(), opts);
    view.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key === 'Escape') end();
      },
      opts,
    );
    canvas.addEventListener(
      'pointerup',
      (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        move(ev);
        end(true);
        if (writer || !moved || !canvas.contains(rig)) return;
        const liveO = host.control(orbitId);
        const liveE = host.control(elevId);
        if (!liveO || !liveE || liveO.value !== first.value || liveE.value !== second.value) return;
        if (!Number.isFinite(nextOrbit) || nextOrbit < liveO.min || nextOrbit > liveO.max) return;
        if (!Number.isFinite(nextElev) || nextElev < liveE.min || nextElev > liveE.max) return;
        const changed: Record<string, number> = {};
        if (nextOrbit !== liveO.value) changed[orbitId] = nextOrbit;
        if (nextElev !== liveE.value) changed[elevId] = nextElev;
        if (Object.keys(changed).length) host.commit(changed);
      },
      opts,
    );
    e.preventDefault();
    e.stopPropagation();
    return true;
  }

  function start(e: PointerEvent) {
    dragged = false;
    if (cancel) {
      if (!e.isPrimary) cancel();
      return;
    }
    if (!e.isPrimary || e.button !== 0 || e.defaultPrevented) return;
    const rig = (e.target as Element).closest<SVGSVGElement>('svg[data-pose-rig]');
    if (!rig) return;
    if (e.shiftKey && rig.hasAttribute('data-pose-move') && startPan(e, rig)) return;
    const target = pick(rig, e);
    const inverse = target?.getScreenCTM()?.inverse();
    if (!target || !inverse || !Number.isFinite(inverse.a)) {
      if (rig.hasAttribute('data-pose-orbit')) startOrbit(e, rig);
      return;
    }
    const gaze = target.hasAttribute('data-pose-gaze');
    const parts = (target.dataset.poseGaze ?? target.dataset.poseJoint ?? '').trim().split(/\s+/);
    const ids = parts.splice(0, gaze ? 2 : 1);
    const a = Number(parts[0]),
      b = Number(parts[1]);
    const first = host.control(ids[0]!);
    const second = gaze ? host.control(ids[1]!) : null;
    if (
      !first ||
      !(first.step > 0) ||
      parts.length !== 2 ||
      !Number.isFinite(a) ||
      !Number.isFinite(b) ||
      (gaze && (!second || !(second.step > 0) || !a || !b || ids[0] === ids[1]))
    ) {
      if (rig.hasAttribute('data-pose-orbit')) startOrbit(e, rig);
      return;
    }
    // SVGMatrix in WebKit and Chromium need not expose DOMMatrix.transformPoint.
    const point = (ev: PointerEvent) => ({
      x: inverse.a * ev.clientX + inverse.c * ev.clientY + inverse.e,
      y: inverse.b * ev.clientX + inverse.d * ev.clientY + inverse.f,
    });
    const initial = point(e);
    const from = Math.atan2(initial.y - b, initial.x - a);
    // A head is often several layers, with ears behind it and an arm passing between, so they all turn as one.
    const handles = [...rig.querySelectorAll<SVGGElement>(gaze ? 'g[data-pose-pupil]' : 'g[data-pose-joint]')].filter(
      (el) => gaze || el.dataset.poseJoint === target.dataset.poseJoint,
    );
    if (!handles.length) return;
    const originals = handles.map((el) => el.getAttribute('transform'));
    const live = rig.hasAttribute('data-pose-live') && host.live ? host.live : null;
    let writer: ReturnType<typeof liveWriter> | null = null;
    let moved = false;
    let patch: Record<string, number> = {};
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      if (!moved) {
        moved = true;
        dragged = true;
        setCursor('grabbing');
        if (live) writer = liveWriter(canvas, live, { [ids[0]!]: first.value, ...(second ? { [ids[1]!]: second.value } : {}) });
      }
      const p = point(ev);
      let preview: string;
      if (gaze && second) {
        const x = limit(first, ((p.x - initial.x) * 100) / a);
        const y = limit(second, ((p.y - initial.y) * 100) / b);
        patch = { [ids[0]!]: x, [ids[1]!]: y };
        preview = 'translate(' + ((x - first.value) * a) / 100 + ' ' + ((y - second.value) * b) / 100 + ')';
      } else {
        const angle = Math.atan2(p.y - b, p.x - a) - from;
        const value = limit(first, (Math.atan2(Math.sin(angle), Math.cos(angle)) * 180) / Math.PI);
        patch = { [ids[0]!]: value };
        preview = 'rotate(' + (value - first.value) + ' ' + a + ' ' + b + ')';
      }
      if (writer) {
        writer.move(patch);
        return;
      }
      handles.forEach((el, i) => {
        el.setAttribute('transform', (originals[i] ?? '') + ' ' + preview);
      });
    };
    const view = canvas.ownerDocument.defaultView!;
    const events = new view.AbortController();
    const end = (keep = false) => {
      events.abort();
      cancel = undefined;
      writer?.end(keep);
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      handles.forEach((el, i) => {
        const t = originals[i];
        if (t == null) el.removeAttribute('transform');
        else el.setAttribute('transform', t);
      });
      resetCursor();
    };
    const stop = (ev: PointerEvent) => {
      if (ev.pointerId === e.pointerId) end();
    };
    const opts = { signal: events.signal };
    canvas.setPointerCapture(e.pointerId);
    cancel = end;
    canvas.addEventListener('pointermove', move, opts);
    canvas.addEventListener('pointercancel', stop, opts);
    canvas.addEventListener('lostpointercapture', stop, opts);
    view.addEventListener('blur', () => end(), opts);
    view.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key === 'Escape') end();
      },
      opts,
    );
    canvas.addEventListener(
      'pointerup',
      (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        move(ev);
        end(true);
        if (writer || !moved || !canvas.contains(target)) return;
        const changed: Record<string, number> = {};
        for (const [id, value] of Object.entries(patch)) {
          const live = host.control(id);
          if (
            !live ||
            live.value !== (id === ids[0] ? first : second)?.value ||
            !Number.isFinite(value) ||
            value < live.min ||
            value > live.max
          )
            return;
          if (value !== live.value) changed[id] = value;
        }
        if (Object.keys(changed).length) host.commit(changed);
      },
      opts,
    );
    e.preventDefault();
    e.stopPropagation();
  }
  canvas.addEventListener('pointerdown', start, true);
  canvas.addEventListener('pointermove', hover, false);
  canvas.addEventListener('pointerleave', resetCursor, false);
  canvas.addEventListener('click', click, true);
  return () => {
    cancel?.();
    resetCursor();
    canvas.removeEventListener('pointerdown', start, true);
    canvas.removeEventListener('pointermove', hover, false);
    canvas.removeEventListener('pointerleave', resetCursor, false);
    canvas.removeEventListener('click', click, true);
  };
}
