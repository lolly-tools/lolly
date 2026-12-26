// SPDX-License-Identifier: MPL-2.0
/**
 * Hover moment-reel playback for `<video>` preview tiles.
 *
 * Short clips (`<= 6s`) already loop quickly from the start, so they play straight
 * through untouched. Longer clips often open on a fade-in or static slate, so once
 * metadata arrives this samples five evenly-spaced moments across 8% to 88% of the
 * duration and plays a short micro-clip from each, paired with a slim bottom progress
 * rail. Zero bytes are fetched until `playMotionPreview` starts the `<video>`.
 */

export const VIDEO_REEL_MIN_DURATION_S = 6;
export const VIDEO_REEL_COUNT = 5;
export const VIDEO_REEL_MOMENT_MS = 1400;

/**
 * Sample `count` evenly-spaced timestamps across `[8%, 88%]` of `durationSeconds`.
 * Returns `[]` for short clips (`<= VIDEO_REEL_MIN_DURATION_S`) or invalid durations
 * so short animations play continuously from `0` without jumping.
 */
export function computeHoverMoments(
  durationSeconds: number,
  count = VIDEO_REEL_COUNT,
): number[] {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= VIDEO_REEL_MIN_DURATION_S) return [];
  const total = Math.max(2, Math.round(count));
  const start = durationSeconds * 0.08;
  const end = durationSeconds * 0.88;
  const step = (end - start) / (total - 1);
  return Array.from({ length: total }, (_, i) => Math.round((start + step * i) * 100) / 100);
}

export interface VideoHoverReelOptions {
  momentMs?: number;
  count?: number;
}

/**
 * Attach a hover moment reel to an actively playing `<video>` element.
 * Returns an idempotent teardown function that clears timers, listeners, and the
 * transient progress bar without forcing any seek on an unloaded video.
 */
export function attachVideoHoverReel(
  video: HTMLVideoElement,
  opts: VideoHoverReelOptions = {},
): () => void {
  const momentMs = opts.momentMs ?? VIDEO_REEL_MOMENT_MS;
  const count = opts.count ?? VIDEO_REEL_COUNT;
  const doc = video.ownerDocument;
  const win = doc.defaultView ?? globalThis;

  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let moments: number[] = [];
  let index = 0;
  let bar: HTMLElement | null = null;
  let fill: HTMLElement | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      win.clearTimeout(timer);
      timer = null;
    }
  };

  const ensureBar = () => {
    if (bar || !video.parentElement) return;
    bar = doc.createElement('span');
    bar.className = 'video-reel-bar';
    bar.setAttribute('aria-hidden', 'true');
    fill = doc.createElement('i');
    bar.append(fill);
    video.after(bar);
  };

  const removeBar = () => {
    bar?.remove();
    bar = null;
    fill = null;
    delete video.dataset.hoverReel;
    delete video.dataset.reelMoment;
    video.style.removeProperty('--reel-progress');
  };

  const paintMoment = (i: number) => {
    const progress = (i + 1) / moments.length;
    video.dataset.hoverReel = 'active';
    video.dataset.reelMoment = `${i + 1}/${moments.length}`;
    video.style.setProperty('--reel-progress', String(progress));
    ensureBar();
    if (fill) fill.style.transform = `scaleX(${progress})`;
  };

  const jumpTo = (i: number) => {
    if (stopped || !moments.length) return;
    index = i % moments.length;
    const target = moments[index]!;
    paintMoment(index);
    try {
      if (Math.abs((video.currentTime || 0) - target) > 0.25) {
        video.currentTime = target;
      }
    } catch {
      /* unseekable media or detached element */
    }
    try {
      void video.play()?.catch(() => { /* refused or unplayable codec */ });
    } catch {
      /* not implemented here */
    }
    clearTimer();
    timer = win.setTimeout(() => jumpTo(index + 1), momentMs);
  };

  const startFromDuration = () => {
    if (stopped) return;
    const next = computeHoverMoments(video.duration, count);
    if (!next.length) {
      clearTimer();
      removeBar();
      return;
    }
    if (moments.length) return;
    moments = next;
    jumpTo(0);
  };

  const onMetadata = () => startFromDuration();
  const onError = () => {
    clearTimer();
    removeBar();
  };

  video.addEventListener('loadedmetadata', onMetadata);
  video.addEventListener('durationchange', onMetadata);
  video.addEventListener('error', onError);
  if (Number.isFinite(video.duration) && video.duration > 0) {
    startFromDuration();
  }

  return () => {
    if (stopped) return;
    stopped = true;
    clearTimer();
    video.removeEventListener('loadedmetadata', onMetadata);
    video.removeEventListener('durationchange', onMetadata);
    video.removeEventListener('error', onError);
    removeBar();
  };
}
