// SPDX-License-Identifier: MPL-2.0
/** Drag an SVG joint or a pair of pupils. Preview locally, then submit one edit on release. */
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
interface Host {
  control(id: string): Slider | null;
  commit(patch: Record<string, number>): void;
}
function limit(start: Slider, delta: number) {
  const { value, min, max, step } = start;
  const rounded = min + Math.round((value + delta - min) / step) * step;
  return Math.max(min, Math.min(max, Number(rounded.toFixed(8))));
}

/** Nearby eye wins over the much larger head. Distances are in screen pixels. */
function pick(rig: SVGSVGElement, event: PointerEvent) {
  let best = event.pointerType === 'mouse' ? 6 : 12;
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

export function wirePose(canvas: HTMLElement, host: Host) {
  let cancel: (() => void) | undefined;
  // A captured pointer can send a synthetic click to the stage background after release.
  let dragged = false;
  function click(e: MouseEvent) {
    if (!dragged || !e.detail) return;
    dragged = false;
    e.preventDefault();
    e.stopImmediatePropagation();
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
    const target = pick(rig, e);
    const inverse = target?.getScreenCTM()?.inverse();
    if (!target || !inverse || !Number.isFinite(inverse.a)) return;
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
    )
      return;
    // SVGMatrix in WebKit and Chromium need not expose DOMMatrix.transformPoint.
    const point = (ev: PointerEvent) => ({
      x: inverse.a * ev.clientX + inverse.c * ev.clientY + inverse.e,
      y: inverse.b * ev.clientX + inverse.d * ev.clientY + inverse.f,
    });
    const initial = point(e);
    const from = Math.atan2(initial.y - b, initial.x - a);
    const handles = gaze ? [...rig.querySelectorAll<SVGGElement>('g[data-pose-pupil]')] : [target];
    if (!handles.length) return;
    const originals = handles.map((el) => el.getAttribute('transform'));
    let moved = false;
    let patch: Record<string, number> = {};
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return;
      moved = true;
      dragged = true;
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
      handles.forEach((el, i) => {
        el.setAttribute('transform', (originals[i] ?? '') + ' ' + preview);
      });
    };
    const view = canvas.ownerDocument.defaultView!;
    const events = new view.AbortController();
    const end = () => {
      events.abort();
      cancel = undefined;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      handles.forEach((el, i) => {
        const t = originals[i];
        if (t == null) el.removeAttribute('transform');
        else el.setAttribute('transform', t);
      });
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
    view.addEventListener('blur', end, opts);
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
        if (!moved || !canvas.contains(target)) return;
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
  canvas.addEventListener('click', click, true);
  return () => {
    cancel?.();
    canvas.removeEventListener('pointerdown', start, true);
    canvas.removeEventListener('click', click, true);
  };
}
