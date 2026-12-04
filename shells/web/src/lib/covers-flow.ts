// SPDX-License-Identifier: MPL-2.0
/**
 * The landing's Cover Flow (plans/177 beat 2) - ONE source for both surfaces.
 * docs/build.ts bundles this file with esbuild into the static /info page's
 * inline covers script, and lib/docs-landing.ts imports it for the in-app
 * reader at #/docs/index. Geometry and motion are shared with the app carousel;
 * the static bundle stays independent of the app runtime.
 *
 * The shared coverflow-motion.ts model drives a real horizontal scroller. Its
 * scrollLeft is the single source of
 * truth, and each cover's transform is a pure function of its LAYOUT offset
 * from the viewport centre - offsetLeft/offsetWidth are transform-independent,
 * so there is no feedback loop. One rAF loop owns scrollLeft, and it runs only
 * while the fan moves:
 *   1. dragging  - the pointer sets it (mouse, pen and touch alike; the strip
 *                  is touch-action: pan-y in fan mode so vertical stays with
 *                  the page);
 *   2. gliding   - at a release the cover nearest the throw's projected end is
 *                  chosen and reached with one spring (Detent's physics); a dot,
 *                  an arrow, a key, the autoplay and a side click use the same
 *                  spring; a trackpad is followed 1:1 and settles on a cover once
 *                  its events stop.
 * CSS scroll-snap is OFF in fan mode. A snap area is the TRANSFORMED border
 * box, so native snap chased the tuck every frame and fought both the settle
 * and the drag (the 2026-09-02 "buggy sideways scroll and drag"). Native
 * horizontal scrolling is off too (overflow-x: hidden in fan mode): WebKit on an
 * iPad would otherwise run its own momentum scroll on the same scroller the
 * pointer handlers are driving, and the two fighting over scrollLeft is what
 * read as "jerky". A script can still set scrollLeft on a hidden-overflow box,
 * which is all this model needs. The fan runs at every width (Andy, 2026-09-03:
 * "now that the coverflow effect is stable we can have it on mobile also") -
 * the scroll-snap filmstrip underneath is what a reader with scripts off gets,
 * and what the markup means on its own.
 *
 * The fan is a LOOP. Sixteen covers are enough to never show an end, so the
 * module clones the last few covers in front of the strip and the first few
 * after it (clones carry a poster in place of a video and are hidden from the
 * accessibility tree), and whenever the centred cover is a clone the scroll
 * position is re-based by one period - the clone and its original are pixel
 * identical, so the jump is invisible. Dots, the Open button and autoplay all
 * work in REAL indices; only the geometry knows about clones.
 *
 * Markup contract (docs/build.ts, covers.json): #coversRoot > #coversStrip >
 * a.cover-card[href][data-hue] with .cover-cap b (the name) - the module adds
 * a.cover-card.is-clone siblings around them; .covers-nav with
 * [data-covers=prev|next] + .covers-dots; .covers-open-btn[data-tpl] whose
 * first child span takes the label. Cards are pointer-events:none in the fan
 * (a z-translated plane is not hit-testable - featured-row.ts's finding), so
 * the ONE clickable control is the Open button outside the 3-D context, and
 * a press on a side cover is mapped by geometry to centre it.
 *
 * Where the fan OPENS: the covers are posed a hue apart (scripts/build-covers.ts
 * - each one is the app wearing a derived design system, so the strip reads as
 * a rainbow), and `data-hue` carries each pose's OKLCH hue. The first cover
 * shown is the one nearest the reader's own accent: the loaded design system's
 * primary (`--brand-primary`, which brand-vars.ts sets on :root in the app and
 * mirrors to localStorage for the static /info page on the same origin), else
 * Lolly's own green. A visitor with a violet brand meets the violet cover first;
 * a fresh visitor (or one on the ink-and-paper starter, which has no hue) meets
 * the Design cover, posed at Lolly's hue.
 */

import { CoverflowGesture, CoverflowMotion, coverflowEventTime, coverflowHaptics, coverflowWheel, type CoverflowGrid } from './coverflow-motion.ts';
import { COVERFLOW_TUCK as CF_TUCK, coverflowPose } from './coverflow-geometry.ts';
import { prefersReducedMotion } from './a11y-prefs.ts';
import { startupMotionHeld } from './startup-motion.ts';

const AXIS_SLOP = 6;            // px before a touch gesture locks horizontal vs vertical
const DRAG_SLOP = 8;            // px a press may travel and still count as a click
const REST_MS = 900;            // a cover must rest centred this long before Open appears
const HOLD_MS = 12000;          // autoplay pause after any hand input
const AUTOPLAY_MS = 4500;
const LOOP_CLONES = 10;         // covers cloned on each side; 10 × the tucked pitch covers a 4K viewport
const OFFSCREEN_SLACK = 1.5;    // covers this many tucked pitches past the viewport edge skip the per-frame transform

interface Geom { el: HTMLElement; center: number; w: number; vc: number }

/**
 * Which way to re-base the loop: the strip holds `clones` copies of the tail,
 * then the `n` real covers, then `clones` copies of the head. With the centred
 * cover at absolute index `cur`, +1 means "jump one period forward" (a tail clone
 * is centred, the real cover a period later must take over), -1 the reverse, 0
 * when a real cover is centred.
 */
export function loopShift(cur: number, clones: number, n: number): -1 | 0 | 1 {
  if (cur < clones) return 1;
  if (cur >= clones + n) return -1;
  return 0;
}

/** The real cover an absolute strip index shows (a clone maps to its original). */
export function realIndexOf(cur: number, clones: number, n: number): number {
  return (((cur - clones) % n) + n) % n;
}

/** localStorage mirror of the loaded design system's light primary (brand-vars.ts
 *  writes it, hex) - how the static landing, which has no brand of its own, learns
 *  the reader's accent. Same-origin with the app, so the key is shared. */
const ACCENT_MIRROR_KEY = 'brand-accent';

/** OKLCH hue (degrees) of an sRGB colour - the same hue space the poses are
 *  spaced in, so "nearest cover" compares like with like. Ottosson's OKLab. */
function oklchHue(r: number, g: number, b: number): number | null {
  const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  if (Math.hypot(a, bb) < 0.02) return null;   // a grey has no hue worth steering by
  const h = (Math.atan2(bb, a) * 180) / Math.PI;
  return h < 0 ? h + 360 : h;
}

function hexHue(hex: string): number | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let s = m[1]!;
  if (s.length === 3) s = s.replace(/./g, (ch) => ch + ch);
  const n = parseInt(s, 16);
  return oklchHue(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/** Lolly's own green (Pine, #30ba78) in OKLCH - where a reader with no chromatic
 *  brand is sent. The Design cover is posed at 157.5° for exactly this reason. */
const LOLLY_HUE = 157.2;

/** The reader's accent hue: the loaded design system's primary first (live var,
 *  then the mirror), else Lolly's own. A grey brand (the starter's ink) has no
 *  hue to steer by and takes the default too. */
function readerHue(): number {
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand-primary').trim();
  if (brand) { const h = hexHue(brand); if (h != null) return h; }
  let mirror = '';
  try { mirror = localStorage.getItem(ACCENT_MIRROR_KEY) ?? ''; } catch { /* storage blocked */ }
  if (mirror) { const h = hexHue(mirror); if (h != null) return h; }
  return LOLLY_HUE;
}

/** Index of the cover whose posed hue is nearest `hue` on the circle; 0 without hues. */
export function nearestCoverIndex(hues: ReadonlyArray<number | null>, hue: number | null): number {
  if (hue == null) return 0;
  let best = 0;
  let bd = Infinity;
  hues.forEach((h, i) => {
    if (h == null || !Number.isFinite(h)) return;
    const d = Math.abs((((h - hue) % 360) + 540) % 360 - 180);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

export function mountCoverFlow(root: ParentNode): void {
  const rootFound = root.querySelector<HTMLElement>('#coversRoot');
  const stripFound = root.querySelector<HTMLElement>('#coversStrip');
  if (!rootFound || !stripFound) return;
  const sectionFound = rootFound.closest<HTMLElement>('.covers-section');
  const navFound = rootFound.querySelector<HTMLElement>('.covers-nav');
  const dotsFound = rootFound.querySelector<HTMLElement>('.covers-dots');
  if (!sectionFound || !navFound || !dotsFound) return;
  if (rootFound.dataset.coversMounted) return;   // a second hydrate reuses the first
  rootFound.dataset.coversMounted = '1';
  // Re-bound as plain HTMLElements so the closures below need no null checks.
  const rootEl: HTMLElement = rootFound;
  const strip: HTMLElement = stripFound;
  const section: HTMLElement = sectionFound;
  const nav: HTMLElement = navFound;
  const dots: HTMLElement = dotsFound;
  const openBtn = rootEl.querySelector<HTMLAnchorElement>('.covers-open-btn');
  // The REAL covers, in covers.json order. Clones are added below and only the
  // geometry sees them; everything user-facing indexes this array.
  const cards = [...strip.querySelectorAll<HTMLElement>('.cover-card:not(.is-clone)')];
  const n = cards.length;
  if (n < 3) return;
  const hues = cards.map((c) => { const v = parseFloat(c.dataset.hue ?? ''); return Number.isFinite(v) ? v : null; });
  const startIdx = nearestCoverIndex(hues, readerHue());
  if (startIdx !== 0) cards.forEach((c, i) => c.classList.toggle('is-cur', i === startIdx));

  // Reduced motion, whichever way the reader asked: the operating system, or the
  // app's own Reduce motion switch (html[data-a11y-motion], which the static
  // page's pre-paint script also sets from the app's saved copy). Read at each use,
  // never latched, so a change while the fan is open applies from the next step.
  const reduced = (): boolean => prefersReducedMotion();
  // The animated covers are muted looping clips; under reduced motion they hold
  // their poster frame instead of playing.
  const videos = cards.map((el) => el.querySelector('video'));
  // Playback is this module's to decide from here: videoPolicy runs the clips
  // (all of them, for now). The autoplay attribute would otherwise restart a
  // clip the policy just paused (reduced motion) as soon as its metadata arrives.
  videos.forEach((v) => { if (v) { v.removeAttribute('autoplay'); v.autoplay = false; if (reduced()) v.pause(); } });

  // ── The loop: clones of the tail before the strip, clones of the head after ──
  // A clone is a poster-only copy (three playing videos are plenty for a tablet;
  // a clone at the edge never needs to move) and is out of the accessibility
  // tree and the tab order. The filmstrip hides them in CSS.
  const K = Math.min(n, LOOP_CLONES);
  const cloneOf = (card: HTMLElement): HTMLElement => {
    const c = card.cloneNode(true) as HTMLElement;
    c.classList.add('is-clone');
    c.classList.remove('is-cur');
    c.removeAttribute('data-i');
    c.removeAttribute('id');
    c.setAttribute('aria-hidden', 'true');
    c.setAttribute('tabindex', '-1');
    const v = c.querySelector('video');
    if (v) {
      const img = document.createElement('img');
      const poster = v.getAttribute('poster');
      if (poster) img.setAttribute('src', poster);
      img.setAttribute('alt', '');
      img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
      v.replaceWith(img);
    }
    return c;
  };
  if (!strip.querySelector('.is-clone')) {
    const head = cards.slice(n - K).map(cloneOf);
    const tail = cards.slice(0, K).map(cloneOf);
    head.forEach((c) => strip.insertBefore(c, cards[0]!));
    tail.forEach((c) => strip.appendChild(c));
  }
  const all = [...strip.querySelectorAll<HTMLElement>('.cover-card')];   // K + n + K, strip order
  const real = (i: number): number => realIndexOf(i, K, n);

  let fan = false;
  let geom: Geom[] = [];
  let period = 0;                 // strip distance between a cover and its clone one loop away
  let raf = 0;
  const motion = new CoverflowMotion();
  const gesture = new CoverflowGesture();
  const haptics = coverflowHaptics(reduced);
  // Polite word to a screen reader of the cover a reader's own input brought to the
  // centre (never the autoplay, which would talk every few seconds).
  const status = document.createElement('p');
  status.className = 'sr-only covers-status';
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  rootEl.appendChild(status);
  let announceArmed = false;
  let restIndex = -1;           // REAL index the fan last came to rest on
  let dragging = false;
  let dragMoved = false;
  let dragPointerId = -1;
  let dragStartX = 0;
  let lastPointerX = 0;
  let dragStartY = 0;
  let dragAxis: 'pending' | 'horizontal' | 'vertical' = 'horizontal';
  let pendingDx = 0;              // pointer travel not yet applied - flushed once per frame
  let hold = 0;
  let hov = false;
  let lastCur = -1;               // REAL index last laid out as current
  let restT: ReturnType<typeof setTimeout> | 0 = 0;

  const dotEls: HTMLButtonElement[] = [];
  if (!dots.childElementCount) {
    cards.forEach((c, i) => {
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'covers-dot';
      d.setAttribute('role', 'tab');
      d.setAttribute('aria-label', c.querySelector('.cover-cap b')?.textContent ?? String(i + 1));
      d.addEventListener('click', () => goReal(i));
      dots.appendChild(d);
      dotEls.push(d);
    });
  }

  const half = (): number => strip.clientWidth / 2;
  const centerOf = (i: number): number => (geom[i]?.center ?? 0) - half();
  /** Every cover's resting position, clones included: the release planner's rows. */
  const grid = (): CoverflowGrid => ({
    origin: centerOf(0),
    // The average spacing, so rounding in one offsetLeft does not drift every row.
    pitch: geom.length > 1 ? (centerOf(geom.length - 1) - centerOf(0)) / (geom.length - 1) : (geom[0]?.w ?? 0),
    count: geom.length,
    at: centerOf,
  });

  /** Snapshot the layout geometry once per (re)layout so the hot loop is write-only. */
  function measure(): void {
    geom = all.map((el) => {
      const w = el.offsetWidth || 1;
      return { el, w, center: el.offsetLeft + w / 2, vc: el.offsetLeft + w / 2 };
    });
    period = (geom[K + n]?.center ?? 0) - (geom[K]?.center ?? 0);
  }

  /** Absolute strip index of the cover nearest the viewport centre. */
  function curIndex(): number {
    const focus = strip.scrollLeft + half();
    let best = 0;
    let bd = Infinity;
    geom.forEach((g, i) => {
      const d = Math.abs(g.center - focus);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  /** Keep the centred cover a REAL one: when a clone is centred, jump a whole
   *  period so its original takes over. Pixel-identical, so nothing visible
   *  moves; the settle target and the drag both ride the same shift. */
  function rebase(): void {
    if (!period) return;
    const shift = loopShift(curIndex(), K, n) * period;
    if (!shift) return;
    strip.scrollLeft += shift;
    motion.shift(shift);
    haptics.shift(shift);
  }

  function nearestTarget(position = strip.scrollLeft): number {
    const h = half();
    let best = strip.scrollLeft;
    let bd = Infinity;
    for (const g of geom) {
      const target = g.center - h;
      const dist = Math.abs(target - position);
      if (dist < bd) { bd = dist; best = target; }
    }
    return best;
  }

  function showOpen(r: number): void {
    if (!openBtn) return;
    const card = cards[r]!;
    openBtn.setAttribute('href', card.getAttribute('href') ?? '#');
    const label = openBtn.firstElementChild;
    if (label) {
      label.textContent = (openBtn.getAttribute('data-tpl') || 'Open {name}')
        .replace('{name}', card.querySelector('.cover-cap b')?.textContent ?? '');
    }
    openBtn.classList.add('is-on');
  }

  /** Every real clip plays (the clones hold posters, so at most the four
   *  posed loops decode at once); Andy 2026-09-03: try them all playing and
   *  see how it performs - if a tablet struggles, narrow this back to the
   *  centred clip and its two neighbours (`d <= 1` on the ring distance).
   *  Under reduced motion every clip holds still on its current frame. */
  function videoPolicy(_r: number): void {
    const still = reduced();
    videos.forEach((v) => {
      if (!v) return;
      if (still) { if (!v.paused) v.pause(); }
      else if (v.paused) void v.play().catch(() => { /* autoplay policy */ });
    });
  }

  function layout(): void {
    if (!fan) return;
    const focus = strip.scrollLeft + half();
    const cur = curIndex();   // decided BEFORE the pass, so exactly one cover is current
    // How many tucked pitches the viewport edge is from the centre, plus slack:
    // a cover beyond that is not drawn at all - no transform write, no
    // compositing - which keeps a 36-card loop as cheap as the handful it shows,
    // and still fills a 4K screen edge to edge.
    const cutoff = half() / ((geom[0]?.w ?? 1) * CF_TUCK) + OFFSCREEN_SLACK;
    geom.forEach((g, i) => {
      const d = (g.center - focus) / g.w;
      const ad = Math.abs(d);
      if (ad > cutoff) {
        if (g.el.style.visibility !== 'hidden') g.el.style.visibility = 'hidden';
        return;
      }
      if (g.el.style.visibility) g.el.style.visibility = '';
      const pose = coverflowPose(d, g.w);
      g.el.style.transform = pose.transform;
      g.el.style.zIndex = pose.zIndex;
      g.vc = g.center + pose.tuck;
    });
    const r = real(cur);
    if (r !== lastCur) {
      // Attribute and class writes only when the centred cover actually changes -
      // a style recalc per frame across every card is what a tablet feels.
      lastCur = r;
      all.forEach((el, i) => {
        const isCur = i === cur;
        el.classList.toggle('is-cur', isCur);
        if (!el.classList.contains('is-clone')) el.setAttribute('aria-hidden', isCur ? 'false' : 'true');
      });
      dotEls.forEach((d, i) => d.setAttribute('aria-current', i === r ? 'true' : 'false'));
      videoPolicy(r);
      clearTimeout(restT);
      openBtn?.classList.remove('is-on');
      // Quiet while the fan moves, an invitation once it settles.
      restT = setTimeout(() => showOpen(r), REST_MS);
    }
  }

  // ── The motion loop ─────────────────────────────────────────────────────
  // Runs only while the fan moves; the resize handler repaints a still fan.
  function loop(): void { if (!raf) raf = requestAnimationFrame(tick); }
  function tick(ts: number): void {
    raf = 0;
    if (!fan || !rootEl.isConnected) return;
    if (dragging) {
      // Pointer travel is applied HERE, once per frame, however many move events
      // arrived - a 120 Hz pointer on a 60 Hz screen otherwise writes scrollLeft
      // twice a frame and WebKit renders the in-between.
      if (pendingDx) { motion.position -= pendingDx; pendingDx = 0; }
      writeMotion();
      loop();
      return;
    }
    motion.advance(ts, grid, reduced());
    writeMotion();
    if (motion.active) loop();
    else settled();
  }

  function writeMotion(): void {
    strip.scrollLeft = motion.position;
    motion.reconcile(strip.scrollLeft);
    haptics.moved(motion.position, grid());
    rebase();
    layout();
  }

  /** At rest: say which cover a reader's own input centred, if it changed. */
  function settled(): void {
    haptics.end();
    const r = real(curIndex());
    if (announceArmed && r !== restIndex) status.textContent = cards[r]?.querySelector('.cover-cap b')?.textContent ?? '';
    announceArmed = false;
    restIndex = r;
  }

  /** Glide onto an ABSOLUTE strip index (a neighbour of the current one, usually). */
  function go(i: number): void {
    if (!fan) return;
    i = Math.max(0, Math.min(all.length - 1, i));
    hold = Date.now() + HOLD_MS;
    announceArmed = true;
    haptics.end();
    motion.reconcile(strip.scrollLeft);
    motion.select(centerOf(i), performance.now(), reduced());
    if (reduced()) writeMotion();
    loop();
  }
  /** The resting position `direction` covers from `from` (a running target), else
   *  from the cover nearest the centre now. */
  function stepFrom(direction: 1 | -1, from: number | undefined): number {
    let i = curIndex();
    if (from !== undefined) {
      let bd = Infinity;
      geom.forEach((_, j) => { const d = Math.abs(centerOf(j) - from); if (d < bd) { bd = d; i = j; } });
    }
    return centerOf(Math.max(0, Math.min(all.length - 1, i + direction)));
  }
  /** Ease onto a REAL cover by the shortest way round the loop. */
  function goReal(r: number): void {
    const cur = curIndex();
    let best = K + r;
    for (const cand of [K + r - n, K + r, K + r + n]) {
      if (cand >= 0 && cand < all.length && Math.abs(cand - cur) < Math.abs(best - cur)) best = cand;
    }
    go(best);
  }

  function enterFan(): void {
    // The reader's-hue cover sits centred when the fan opens.
    const keep = K + startIdx;
    fan = true;
    section.classList.add('covers--fan');
    nav.hidden = false;
    all.forEach((el) => el.setAttribute('draggable', 'false'));
    measure();
    strip.scrollLeft = centerOf(keep);
    motion.reset(strip.scrollLeft);
    lastCur = -1;
    layout();
    restIndex = real(curIndex());
  }
  enterFan();

  addEventListener('resize', () => {
    if (!fan) return;
    const cur = curIndex();
    measure();
    strip.scrollLeft = centerOf(cur);
    motion.reset(strip.scrollLeft);
    rebase();
    layout();
  }, { passive: true });
  // A scroll that slips past the model (keyboard scrolling of the scroller under
  // the last click, focus scrolling) repaints the fan from the new position and,
  // once it stops, settles onto the nearest cover.
  let nativeSettleT: ReturnType<typeof setTimeout> | 0 = 0;
  strip.addEventListener('scroll', () => {
    if (!fan || raf || dragging) return;
    layout();
    clearTimeout(nativeSettleT);
    nativeSettleT = setTimeout(() => {
      if (raf || dragging) return;
      motion.reconcile(strip.scrollLeft);
      motion.select(nearestTarget(), performance.now(), reduced());
      if (reduced()) writeMotion();
      loop();
    }, 120);
  }, { passive: true });

  // ── Input ────────────────────────────────────────────────────────────────
  rootEl.querySelector('[data-covers="prev"]')?.addEventListener('click', () => go(curIndex() - 1));
  rootEl.querySelector('[data-covers="next"]')?.addEventListener('click', () => go(curIndex() + 1));
  rootEl.addEventListener('keydown', (e) => {
    rootEl.removeAttribute('data-focus-by');
    if (!fan) return;
    if (e.key === 'ArrowLeft') { go(curIndex() - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(curIndex() + 1); e.preventDefault(); }
  });

  // A horizontal trackpad swipe is followed 1:1 and settles on a cover when its
  // events stop; a notched mouse wheel steps one cover per notch. A vertical
  // wheel ALWAYS falls through to the page - the strip never captures it.
  const wheel = coverflowWheel(motion, {
    grid,
    step: stepFrom,
    reduced,
    kick: () => {
      hold = Date.now() + HOLD_MS;
      announceArmed = true;
      haptics.end();
      if (reduced()) writeMotion();
      loop();
    },
  });
  strip.addEventListener('wheel', (e) => {
    if (!fan) return;
    motion.reconcile(strip.scrollLeft);
    wheel(e);
  }, { passive: false });

  strip.addEventListener('pointerdown', (e) => {
    if (!fan || dragging || !e.isPrimary) return;
    if (e.pointerType !== 'touch' && e.button !== 0 && e.button !== 1) return;
    motion.reset(strip.scrollLeft);
    haptics.begin(e.pointerType, strip.scrollLeft);
    dragging = true;
    dragMoved = false;
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    lastPointerX = e.clientX;
    dragStartY = e.clientY;
    dragAxis = e.pointerType === 'touch' ? 'pending' : 'horizontal';
    gesture.start(e.clientX, coverflowEventTime(e.timeStamp));
    pendingDx = 0;
    hold = Date.now() + HOLD_MS;
    section.classList.add('covers--dragging');
    // Mouse and pen: capture immediately and stop the browser's own drag/select.
    // Touch defers capture until horizontal intent locks so pan-y vertical scroll stays free.
    if (e.pointerType !== 'touch') {
      try { strip.setPointerCapture(e.pointerId); } catch { /* best effort */ }
      e.preventDefault();
      loop();
    }
  });
  // A middle press must pan, not engage the browser's autoscroll.
  strip.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  strip.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== dragPointerId) return;
    const moveTs = coverflowEventTime(e.timeStamp);
    if (dragAxis === 'pending') {
      const x = Math.abs(e.clientX - dragStartX), y = Math.abs(e.clientY - dragStartY);
      gesture.move(e.clientX, moveTs);
      if (Math.max(x, y) <= AXIS_SLOP) return;
      dragAxis = x >= y ? 'horizontal' : 'vertical';
      if (dragAxis === 'vertical') {
        dragging = false;
        dragPointerId = -1;
        haptics.end();
        section.classList.remove('covers--dragging');
        return;
      }
      loop();
    }
    if (dragAxis === 'vertical') return;
    const dx = e.clientX - lastPointerX;
    if (Math.abs(e.clientX - dragStartX) > DRAG_SLOP) { dragMoved = true; announceArmed = true; }
    pendingDx += dx;
    gesture.move(e.clientX, moveTs);
    lastPointerX = e.clientX;
    if (e.pointerType !== 'touch') e.preventDefault();
  });
  const endDrag = (e: PointerEvent): void => {
    if (!dragging || e.pointerId !== dragPointerId) return;
    if (e.type === 'lostpointercapture' && e.target !== strip) return;
    dragging = false;
    dragPointerId = -1;
    section.classList.remove('covers--dragging');
    if (pendingDx) { motion.position -= pendingDx; pendingDx = 0; writeMotion(); }
    // Take focus on RELEASE: Chrome's own press handling still moves focus to
    // the body after a cancelled pointerdown, so a focus() there is undone by
    // the time the keys arrive. After the release it sticks, and the region's
    // arrow-key handler owns the strip from here (no scroll jump). The focus is
    // marked as pointer-made so the stylesheet can hold back the keyboard ring
    // (browsers differ on whether a scripted focus() after a click gets one -
    // Andy saw the whole fan outlined after a drag); the mark clears on the
    // first key or when focus leaves, so keyboard users still see the ring.
    if (e.pointerType !== 'touch') { rootEl.setAttribute('data-focus-by', 'pointer'); rootEl.focus({ preventScroll: true }); }
    const still = reduced();
    const endTs = coverflowEventTime(e.timeStamp);
    // Plan the glide now: the cover nearest the throw's projected end, one spring.
    motion.release(gesture.release(endTs, e.type !== 'pointerup' || !dragMoved, still), endTs, grid(), still);
    if (still) writeMotion();
    if (!dragMoved && e.type === 'pointerup' && e.button === 0) {
      // Cards are pointer-events:none, so map the press to a cover by its DRAWN
      // centre (layout centre + this frame's tuck) and centre that cover.
      const x = e.clientX - strip.getBoundingClientRect().left + strip.scrollLeft;
      let bi = -1;
      let bd = Infinity;
      geom.forEach((g, i) => {
        const d = Math.abs(g.vc - x);
        if (d < bd) { bd = d; bi = i; }
      });
      if (bi >= 0 && bi !== curIndex()) { go(bi); return; }
    }
    loop();
  };
  strip.addEventListener('pointerup', endDrag);
  strip.addEventListener('pointercancel', endDrag);
  strip.addEventListener('lostpointercapture', endDrag);

  rootEl.addEventListener('mouseenter', () => { hov = true; });
  rootEl.addEventListener('mouseleave', () => { hov = false; });
  rootEl.addEventListener('focusin', () => { hov = true; });
  rootEl.addEventListener('focusout', () => { hov = false; rootEl.removeAttribute('data-focus-by'); });

  // The autoplay beat runs whatever the setting, and asks it on every beat: a fan
  // opened under reduced motion starts stepping once the reader turns it off, and
  // one turned on mid-play stops at the next beat with its clips held still.
  const timer = setInterval(() => {
    if (!rootEl.isConnected) { clearInterval(timer); return; }
    videoPolicy(lastCur);
    if (reduced() || !fan || hov || dragging || Date.now() < hold || document.hidden || motion.active || startupMotionHeld()) return;
    // Always one step on: the loop re-bases, so there is no "back to the start".
    motion.select(centerOf(curIndex() + 1), performance.now());
    loop();
  }, AUTOPLAY_MS);
}
