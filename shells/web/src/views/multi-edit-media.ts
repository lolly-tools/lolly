// SPDX-License-Identifier: MPL-2.0
/**
 * Post-paint media enhancers, pooled WebGL studio mounting, sequence playhead clocks,
 * and synced `.me-gridbar` Play/Pause + timeline scrubber controls for Multi-edit (`#/multi`).
 */
import type { InputValue } from '../../../../engine/src/inputs.ts';
import type { LoadedTool } from '../../../../engine/src/loader.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { createSequenceTime, type SequenceTimeSession } from '../bridge/sequence-dom.ts';
import { getTool } from '../bridge/tool-loader.ts';
import { t } from '../i18n.ts';
import { iconNode } from '../lib/icon-node.ts';
import { ensureMotionTokens } from '../lib/motion-tokens.ts';
import {
  STUDIO_POOL_BUDGET,
  acquireStudioRenderer,
  type StudioLease,
} from '../lib/studio3d/pool.ts';
import type { WebToolHost } from './tool.ts';

export interface MediaMember {
  tool: LoadedTool;
  runtime: Runtime | null;
  canvasEl: HTMLElement;
  renderGen: number;
  dirty: boolean;
}

const SEQ_ATTR_SEL = '[data-t-start], [data-t-kf], [data-t-z], [data-t-rx], [data-t-ry], [data-cam], [data-sequence]';

function formatSeconds(ms: number): string {
  const sec = Math.max(0, ms) / 1000;
  return `${sec.toFixed(1)}s`;
}

function canvasKeyframeAnimations(canvasEl: HTMLElement): Animation[] {
  if (typeof canvasEl.getAnimations !== 'function') return [];
  return canvasEl
    .getAnimations({ subtree: true })
    .filter((anim) => !('transitionProperty' in anim));
}

function animationDurationMs(anim: Animation): number {
  const timing = anim.effect?.getComputedTiming?.();
  if (!timing) return 0;
  const end = Number(timing.endTime);
  if (Number.isFinite(end) && end > 0) return end;
  const dur = Number(timing.duration);
  if (Number.isFinite(dur) && dur > 0) return dur;
  const active = Number(timing.activeDuration);
  if (Number.isFinite(active) && active > 0) return active;
  return 0;
}

function manifestVideoDurationMs(member: MediaMember): number {
  const render = member.tool.manifest.render;
  if (render?.mode !== 'video') return 0;
  const direct = Number(render.duration);
  if (Number.isFinite(direct) && direct > 0) return direct * 1000;
  const videoCfg = render.video;
  const nested = videoCfg ? Number(videoCfg.duration) : 0;
  return Number.isFinite(nested) && nested > 0 ? nested * 1000 : 0;
}

export interface MultiEditMediaController {
  /** Tear down live players, sequence sessions, and pooled WebGL leases on card `index` before repaint. */
  beforePaint(index: number): void;
  /** Mount media/scene/studio/sequence enhancers on card `index` after template hydration. */
  afterPaint(index: number, gen: number): void;
  /** Toggle or set grid-wide motion pause state. */
  setPaused(paused: boolean): void;
  /** Seek every mounted variation card to `ms`. */
  seek(ms: number): void;
  /** Whether motion is currently paused. */
  isPaused(): boolean;
  /** Re-evaluate moving content across mounted cards and update the gridbar controls. */
  refreshMotionBar(): void;
  dispose(): void;
}

export function mountMultiEditMedia(opts: {
  viewEl: HTMLElement;
  host: WebToolHost;
  members: MediaMember[];
  onPausedChanged?: (paused: boolean) => void;
}): MultiEditMediaController {
  const { viewEl, host, members, onPausedChanged } = opts;
  const doc = viewEl.ownerDocument;
  const gridEl = viewEl.querySelector<HTMLElement>('[data-me-grid]');
  const gridbar = viewEl.querySelector<HTMLElement>('.me-gridbar');
  const zoomBox = gridbar?.querySelector<HTMLElement>('[data-me-zoom]') ?? null;

  let lottieMod: typeof import('./lottie-mount.ts') | null = null;
  let videoMod: typeof import('./video-mount.ts') | null = null;
  let animSvgMod: typeof import('./anim-svg-mount.ts') | null = null;
  let sceneMod: typeof import('../lib/design-scene-mount.ts') | null = null;
  let studioMod: typeof import('../lib/studio3d/mount.ts') | null = null;

  const seqSessions: Array<SequenceTimeSession | null> = members.map(() => null);
  const studioLeases: Array<StudioLease | null> = members.map(() => null);

  let disposed = false;
  let paused = false;
  let playheadMs = 0;
  let maxDurationMs = 0;
  let clockRaf = 0;
  let lastTickAt = 0;

  // ── Gridbar Motion Cluster ([data-me-motion-bar]) ───────────────────────────
  const motionBar = doc.createElement('div');
  motionBar.className = 'me-bar-cluster me-motion-bar';
  motionBar.dataset.meMotionBar = '';
  motionBar.hidden = true;

  const toggleBtn = doc.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'me-zoom-btn me-motion-toggle';
  toggleBtn.dataset.meMotionToggle = '';
  toggleBtn.setAttribute('aria-pressed', 'false');
  toggleBtn.setAttribute('aria-label', t('Pause motion'));

  const scrubInput = doc.createElement('input');
  scrubInput.type = 'range';
  scrubInput.className = 'me-motion-scrub';
  scrubInput.dataset.csUpgraded = 'native';
  scrubInput.dataset.meMotionScrub = '';
  scrubInput.min = '0';
  scrubInput.max = '1000';
  scrubInput.step = '16';
  scrubInput.value = '0';
  scrubInput.setAttribute('aria-label', t('Scrub timeline'));
  scrubInput.hidden = true;

  const timeRead = doc.createElement('span');
  timeRead.className = 'me-zoom-read me-motion-time';
  timeRead.dataset.meMotionTime = '';
  timeRead.hidden = true;

  motionBar.append(toggleBtn, scrubInput, timeRead);
  if (gridbar) {
    gridbar.insertBefore(motionBar, zoomBox);
  }

  function paintToggleButton(): void {
    toggleBtn.setAttribute('aria-pressed', String(paused));
    toggleBtn.title = paused ? t('Play') : t('Pause');
    const glyph = iconNode(paused ? 'play' : 'pause', doc);
    if (glyph) toggleBtn.replaceChildren(glyph);
    else toggleBtn.textContent = paused ? '▶' : '⏸';
  }
  paintToggleButton();

  function updateScrubberReadout(): void {
    if (maxDurationMs <= 0) {
      scrubInput.hidden = true;
      timeRead.hidden = true;
      return;
    }
    scrubInput.hidden = false;
    timeRead.hidden = false;
    const roundedMax = Math.max(100, Math.round(maxDurationMs));
    if (scrubInput.max !== String(roundedMax)) scrubInput.max = String(roundedMax);
    const clamped = Math.max(0, Math.min(playheadMs, roundedMax));
    scrubInput.value = String(Math.round(clamped));
    timeRead.textContent = `${formatSeconds(clamped)} / ${formatSeconds(roundedMax)}`;
  }

  function computeMotionMetrics(): { hasMoving: boolean; durationMs: number } {
    let hasMoving = false;
    let bestDuration = 0;

    members.forEach((m, i) => {
      const canvasEl = m.canvasEl;
      if (!canvasEl) return;

      const seq = seqSessions[i];
      const seqDur = seq ? seq.durationMs() : 0;
      if (seqDur > 0) {
        hasMoving = true;
        bestDuration = Math.max(bestDuration, seqDur);
      } else if (seq) {
        hasMoving = true;
      }

      const mfDur = manifestVideoDurationMs(m);
      if (m.tool.manifest.render?.mode === 'video') {
        hasMoving = true;
        bestDuration = Math.max(bestDuration, mfDur);
      }

      const videos = canvasEl.querySelectorAll<HTMLVideoElement>('video');
      if (videos.length > 0) {
        hasMoving = true;
        for (const vid of videos) {
          if (Number.isFinite(vid.duration) && vid.duration > 0) {
            bestDuration = Math.max(bestDuration, vid.duration * 1000);
          }
        }
      }

      const lotties = canvasEl.querySelectorAll('[data-lottie-src]');
      if (lotties.length > 0) {
        hasMoving = true;
        if (lottieMod) {
          for (const el of lotties) {
            const anim = lottieMod.lottiePlayerFor(el);
            if (anim && anim.frameRate > 0 && anim.totalFrames > 0) {
              bestDuration = Math.max(bestDuration, (anim.totalFrames / anim.frameRate) * 1000);
            }
          }
        }
      }

      if (canvasEl.querySelector('[data-anim-src]')) {
        hasMoving = true;
      }

      const anims = canvasKeyframeAnimations(canvasEl);
      if (anims.length > 0) {
        hasMoving = true;
        for (const anim of anims) {
          bestDuration = Math.max(bestDuration, animationDurationMs(anim));
        }
      }
    });

    return { hasMoving, durationMs: bestDuration };
  }

  function applyMediaTime(ms: number, seekCssAndMedia: boolean): void {
    members.forEach((m, i) => {
      const canvasEl = m.canvasEl;
      if (!canvasEl) return;

      const seq = seqSessions[i];
      if (seq) {
        try {
          seq.apply(ms);
        } catch {
          /* ignore transient frame pose errors */
        }
      }

      if (!seekCssAndMedia) return;

      for (const vid of canvasEl.querySelectorAll<HTMLVideoElement>('video')) {
        if (paused) vid.pause?.();
        if (Number.isFinite(vid.duration) && vid.duration > 0) {
          try {
            vid.currentTime = (ms / 1000) % vid.duration;
          } catch {
            /* metadata not ready */
          }
        }
      }

      if (lottieMod) {
        for (const el of canvasEl.querySelectorAll('[data-lottie-src]')) {
          const anim = lottieMod.lottiePlayerFor(el);
          if (!anim || !(anim.frameRate > 0) || !(anim.totalFrames > 0)) continue;
          const rawFrame = (ms / 1000) * anim.frameRate;
          const frame = anim.loop ? rawFrame % anim.totalFrames : Math.min(rawFrame, anim.totalFrames - 1);
          if (paused) anim.goToAndStop(frame, true);
          else anim.goToAndPlay(frame, true);
        }
      }

      for (const svg of canvasEl.querySelectorAll('svg')) {
        const smil = svg as SVGSVGElement & {
          pauseAnimations?: () => void;
          setCurrentTime?: (seconds: number) => void;
        };
        try {
          if (paused) smil.pauseAnimations?.();
          smil.setCurrentTime?.(ms / 1000);
        } catch {
          /* SMIL optional */
        }
      }

      for (const anim of canvasKeyframeAnimations(canvasEl)) {
        try {
          if (paused) anim.pause();
          const timing = anim.effect?.getComputedTiming?.();
          const end = Number(timing?.endTime);
          const dur = Number(timing?.duration);
          if (Number.isFinite(end) && end > 0) {
            anim.currentTime = Math.min(ms, end);
          } else if (Number.isFinite(dur) && dur > 0) {
            anim.currentTime = ms % dur;
          } else {
            anim.currentTime = ms;
          }
        } catch {
          /* read-only timeline */
        }
      }
    });
  }

  function syncPlayPauseOnDom(): void {
    gridEl?.classList.toggle('is-motion-paused', paused);
    paintToggleButton();

    for (const m of members) {
      const canvasEl = m.canvasEl;
      if (!canvasEl) continue;

      for (const vid of canvasEl.querySelectorAll<HTMLVideoElement>('video')) {
        if (paused) vid.pause?.();
        else vid.play?.()?.catch(() => {});
      }

      if (lottieMod) {
        for (const el of canvasEl.querySelectorAll('[data-lottie-src]')) {
          const anim = lottieMod.lottiePlayerFor(el);
          if (!anim) continue;
          if (paused) anim.pause();
          else anim.play();
        }
      }

      for (const svg of canvasEl.querySelectorAll('svg')) {
        const smil = svg as SVGSVGElement & {
          pauseAnimations?: () => void;
          unpauseAnimations?: () => void;
        };
        try {
          if (paused) smil.pauseAnimations?.();
          else smil.unpauseAnimations?.();
        } catch {
          /* SMIL optional */
        }
      }

      for (const anim of canvasKeyframeAnimations(canvasEl)) {
        try {
          if (paused) anim.pause();
          else anim.play();
        } catch {
          /* ignore */
        }
      }
    }
  }

  function stopClockLoop(): void {
    if (clockRaf) {
      cancelAnimationFrame(clockRaf);
      clockRaf = 0;
    }
    lastTickAt = 0;
  }

  function needsClockLoop(): boolean {
    if (paused || disposed) return false;
    if (maxDurationMs <= 0) return false;
    return seqSessions.some((s) => s !== null) || !motionBar.hidden;
  }

  function tickClock(now: number): void {
    clockRaf = 0;
    if (!needsClockLoop()) return;
    if (lastTickAt > 0 && maxDurationMs > 0) {
      const dt = Math.max(0, Math.min(250, now - lastTickAt));
      playheadMs = (playheadMs + dt) % maxDurationMs;
      // Only sequence clocks need per-frame JS posing during normal playback;
      // native <video>, Lottie, and CSS @keyframes advance on their own engines.
      if (seqSessions.some((s) => s !== null)) {
        applyMediaTime(playheadMs, false);
      }
      updateScrubberReadout();
    }
    lastTickAt = now;
    clockRaf = requestAnimationFrame(tickClock);
  }

  function ensureClockLoop(): void {
    if (!needsClockLoop()) {
      stopClockLoop();
      return;
    }
    if (!clockRaf) {
      lastTickAt = 0;
      clockRaf = requestAnimationFrame(tickClock);
    }
  }

  function refreshMotionBar(): void {
    if (disposed) return;
    const { hasMoving, durationMs } = computeMotionMetrics();
    maxDurationMs = durationMs;
    motionBar.hidden = !hasMoving;
    if (maxDurationMs > 0 && playheadMs > maxDurationMs) {
      playheadMs = playheadMs % maxDurationMs;
    }
    updateScrubberReadout();
    ensureClockLoop();
  }

  function setPaused(next: boolean): void {
    if (paused === next) return;
    paused = next;
    syncPlayPauseOnDom();
    if (paused) {
      stopClockLoop();
      applyMediaTime(playheadMs, true);
    } else {
      ensureClockLoop();
    }
    onPausedChanged?.(paused);
  }

  function seek(ms: number): void {
    const bound = maxDurationMs > 0 ? maxDurationMs : Math.max(0, ms);
    playheadMs = Math.max(0, Math.min(ms, bound));
    if (!paused) {
      paused = true;
      syncPlayPauseOnDom();
      stopClockLoop();
      onPausedChanged?.(true);
    }
    applyMediaTime(playheadMs, true);
    updateScrubberReadout();
  }

  toggleBtn.addEventListener('click', () => setPaused(!paused));
  scrubInput.addEventListener('input', () => {
    seek(Number(scrubInput.value));
  });

  function releaseStudioCard(index: number): void {
    const m = members[index];
    if (m?.canvasEl) studioMod?.destroyToolStudio(m.canvasEl);
    const lease = studioLeases[index];
    if (lease) {
      studioLeases[index] = null;
      lease.release();
    }
  }

  function beforePaint(index: number): void {
    const m = members[index];
    if (!m?.canvasEl) return;
    lottieMod?.destroyLottiePlayers(m.canvasEl);
    releaseStudioCard(index);
    const seq = seqSessions[index];
    if (seq) {
      seqSessions[index] = null;
      try {
        seq.restore();
      } catch {
        /* detached */
      }
    }
  }

  async function mountStudioForCard(member: MediaMember, index: number, gen: number): Promise<void> {
    const { canvasEl } = member;
    const isCurrent = () => !disposed && gen === member.renderGen && canvasEl.isConnected;
    if (!isCurrent()) return;

    if (!studioMod) {
      studioMod = await import('../lib/studio3d/mount.ts');
    }
    const mod = studioMod;
    await ensureMotionTokens(host).catch(() => {});
    if (!isCurrent()) return;

    const read = async (url: string, signal: AbortSignal): Promise<Uint8Array> => {
      signal.throwIfAborted();
      if (!host.assets.bytes) throw new Error('Asset bytes are unavailable in this app.');
      const bytes = await host.assets.bytes(url);
      signal.throwIfAborted();
      return bytes;
    };

    const rt = member.runtime;
    if (member.tool.manifest.singleInstance) {
      await mod.mountToolStudio(canvasEl, {
        isCurrent,
        read,
        shapeText: mod.studioShaperFor(host),
        setInput: rt
          ? (id, value) => {
              member.dirty = true;
              void rt.setInput(id, value as InputValue);
            }
          : undefined,
      });
      return;
    }

    const totalNonSingleStudios = members.filter(
      (item) =>
        !item.tool.manifest.singleInstance &&
        Boolean(item.canvasEl?.querySelector('[data-lolly-studio]')),
    ).length;

    const lease = await acquireStudioRenderer('sheet');
    if (!isCurrent()) {
      lease.release();
      return;
    }

    // Within pool budget (<= 2 cards), hold the pooled lease for live display;
    // above budget, render a poster snapshot and immediately return the lease so WebGL contexts never exhaust.
    if (totalNonSingleStudios <= STUDIO_POOL_BUDGET) {
      studioLeases[index] = lease;
      await mod.mountToolStudio(canvasEl, {
        isCurrent,
        read,
        shapeText: mod.studioShaperFor(host),
        lease,
        setInput: rt
          ? (id, value) => {
              member.dirty = true;
              void rt.setInput(id, value as InputValue);
            }
          : undefined,
      });
      return;
    }

    try {
      await mod.mountToolStudio(canvasEl, {
        isCurrent,
        read,
        shapeText: mod.studioShaperFor(host),
        lease,
      });
      if (!isCurrent()) return;
      const marker = canvasEl.querySelector<HTMLElement>('[data-lolly-studio]');
      const renderedCanvas = marker?.querySelector<HTMLCanvasElement>('canvas');
      let dataUrl: string | null = null;
      if (renderedCanvas) {
        try {
          dataUrl = renderedCanvas.toDataURL('image/png');
        } catch {
          dataUrl = null;
        }
      }
      mod.destroyToolStudio(canvasEl);
      if (marker && dataUrl) {
        const poster = doc.createElement('img');
        poster.className = 'me-preview';
        poster.alt = '';
        poster.src = dataUrl;
        marker.replaceChildren(poster);
      }
    } finally {
      lease.release();
    }
  }

  function afterPaint(index: number, gen: number): void {
    const member = members[index];
    if (!member?.canvasEl || disposed) return;
    const { canvasEl } = member;
    const isCurrent = () => !disposed && gen === member.renderGen && canvasEl.isConnected;

    // 1. Sequence clock
    if (canvasEl.querySelector(SEQ_ATTR_SEL)) {
      const session = createSequenceTime(canvasEl);
      if (session.durationMs() > 0 || canvasEl.querySelector('[data-t-start], [data-t-kf]')) {
        seqSessions[index] = session;
        try {
          session.apply(playheadMs);
        } catch {
          /* ignore */
        }
      }
    }

    // 2. Lottie players
    if (lottieMod || canvasEl.querySelector('[data-lottie-src]')) {
      void (lottieMod ? Promise.resolve(lottieMod) : import('./lottie-mount.ts').then((m) => (lottieMod = m)))
        .then((m) => m.mountLottiePlayers(canvasEl, { isCurrent }))
        .then(() => {
          if (!isCurrent()) return;
          if (paused) applyMediaTime(playheadMs, true);
          refreshMotionBar();
        })
        .catch((err) => console.warn('multi-edit lottie mount failed:', err));
    }

    // 3. Video position-keeper & decode settle
    if (videoMod || canvasEl.querySelector('video[data-video-key]')) {
      void (videoMod ? Promise.resolve(videoMod) : import('./video-mount.ts').then((m) => (videoMod = m)))
        .then((m) => m.mountVideoPlayers(canvasEl, { isCurrent }))
        .then(() => {
          if (!isCurrent()) return;
          if (paused) applyMediaTime(playheadMs, true);
          refreshMotionBar();
        })
        .catch((err) => console.warn('multi-edit video mount failed:', err));
    }
    for (const vid of canvasEl.querySelectorAll<HTMLVideoElement>('video')) {
      vid.addEventListener('loadedmetadata', () => refreshMotionBar(), { once: true });
      if (paused) vid.pause?.();
    }

    // 4. Animated SVG markers
    if (canvasEl.querySelector('[data-anim-src]')) {
      void (animSvgMod ? Promise.resolve(animSvgMod) : import('./anim-svg-mount.ts').then((m) => (animSvgMod = m)))
        .then((m) => m.mountAnimSvgPlayers(canvasEl, { isCurrent }))
        .then(() => {
          if (!isCurrent()) return;
          if (paused) applyMediaTime(playheadMs, true);
          refreshMotionBar();
        })
        .catch((err) => console.warn('multi-edit anim-svg mount failed:', err));
    }

    // 5. Design 3D scene boxes (poster mode via bounded pool)
    if (sceneMod || canvasEl.querySelector('[data-lolly-scene]')) {
      void (sceneMod
        ? Promise.resolve(sceneMod)
        : import('../lib/design-scene-mount.ts').then((m) => (sceneMod = m)))
        .then((m) =>
          m.mountDesignScenes(canvasEl, {
            host,
            isCurrent,
            manifest: () => getTool(m.DESIGN_SCENE_TOOL).then((tool) => tool.manifest),
          }),
        )
        .catch((err) => console.warn('multi-edit design scene mount failed:', err));
    }

    // 6. 3D Studio tool canvases (pooled WebGL lease for non-singleInstance)
    if (canvasEl.querySelector('[data-lolly-studio]')) {
      void mountStudioForCard(member, index, gen).catch((err) =>
        console.warn('multi-edit studio mount failed:', err),
      );
    }

    if (paused) {
      syncPlayPauseOnDom();
      applyMediaTime(playheadMs, true);
    }
    refreshMotionBar();
  }

  return {
    beforePaint,
    afterPaint,
    setPaused,
    seek,
    isPaused: () => paused,
    refreshMotionBar,
    dispose() {
      disposed = true;
      stopClockLoop();
      for (let i = 0; i < members.length; i++) {
        beforePaint(i);
      }
      lottieMod?.destroyLottiePlayers(viewEl);
      videoMod?.destroyVideoPlayers();
      sceneMod?.destroyDesignScenes(viewEl);
      motionBar.remove();
    },
  };
}
