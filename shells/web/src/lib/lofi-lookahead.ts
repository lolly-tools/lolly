// SPDX-License-Identifier: MPL-2.0
import type { LofiBar } from '../../../../engine/src/lofi-compose.ts';
import { bowRequest, haveBow, keepBow, TAKES, type BowRequest, type BowSample } from './lofi-string-section.ts';

/**
 * A chord of bowed strings can take longer to synthesise than the audio queue.
 * Prepare both takes of the next few tones out of band. Which one plays still
 * comes from the live random stream. One note can be in flight and each new
 * cue replaces the rest of the work. A miss uses the identical synchronous
 * renderer, including in shells without workers.
 */
export class StringLookahead {
  private worker: Worker | null = null;
  private disabled = false;
  private pending: BowRequest | null = null;
  private wanted = new Map<string, BowRequest>();
  private cue: { ready: () => void; timer: ReturnType<typeof setTimeout> } | null = null;
  private readonly ctx: BaseAudioContext;

  constructor(ctx: BaseAudioContext) { this.ctx = ctx; }

  prepare(score: readonly LofiBar[], start: number, level: number, pad: number): void {
    if (this.cue || this.disabled || typeof Worker === 'undefined') return;
    this.collect(score, start, level, pad, false);
    this.pump();
  }

  /** An unfamiliar chord can cost several audio quanta per player. Let the
   * old passage run until the destination can start as one chord. Subsequent
   * taps supersede the request, even when the worker is busy with a take. */
  beforeCue(score: readonly LofiBar[], start: number, level: number, pad: number, ready: () => void): void {
    this.cancelCue();
    if (this.disabled || typeof Worker === 'undefined') { ready(); return; }
    this.collect(score, start, level, pad, true);
    if (!this.wanted.size) { ready(); return; }
    this.cue = { ready, timer: setTimeout(() => this.fallback(), 3000) };
    this.pump();
  }

  private cancelCue(): void {
    if (this.cue) clearTimeout(this.cue.timer);
    this.cue = null;
  }

  private fallback(): void {
    const cue = this.cue;
    this.stop();
    cue?.ready();
  }

  private collect(score: readonly LofiBar[], start: number, level: number, pad: number, first: boolean): void {
    this.wanted.clear();
    for (let i = start; i < Math.min(score.length, start + (first ? 1 : 6)); i++) {
      const bar = score[i]!;
      const keys = bar.voices?.keys ?? bar.tune.style.keys;
      const second = bar.voices?.pad ?? 'strings';
      if (keys !== 'strings' && !bar.notes.some(n => n.voice === 'pad')) continue;
      for (const n of bar.notes) {
        if (first && n.beat * (60 / bar.tune.bpm) > 0.5) continue;
        if (!(n.voice === 'keys' && keys === 'strings') && !(n.voice === 'pad' && second === 'strings')) continue;
        const vel = n.vel * bar.level * level * (n.voice === 'pad' ? pad : 1);
        for (let take = 0; take < TAKES; take++) {
          const req = bowRequest(this.ctx.sampleRate, n.midi, vel, n.dur * (60 / bar.tune.bpm), take);
          if (!haveBow(this.ctx, req.key)) this.wanted.set(req.key, req);
          // Keep only a chord or two in the queue, even on dense scores.
          if (this.wanted.size >= 12) return;
        }
      }
    }
  }

  private pump(): void {
    if (this.pending || this.disabled) return;
    for (const [key, request] of this.wanted) {
      if (haveBow(this.ctx, key)) { this.wanted.delete(key); continue; }
      try {
        if (!this.worker) {
          this.worker = new Worker(new URL('./lofi-bow-worker.ts', import.meta.url), { type: 'module' });
          this.worker.onerror = e => { e.preventDefault(); this.fallback(); };
          this.worker.onmessage = (event: MessageEvent<BowSample>) => {
            const ready = this.pending;
            this.pending = null;
            if (ready && this.wanted.delete(ready.key) && !haveBow(this.ctx, ready.key)) {
              keepBow(this.ctx, ready, event.data);
            }
            this.pump();
          };
        }
        this.pending = request;
        this.worker.postMessage(request);
      } catch { this.fallback(); }
      return;
    }
    const cue = this.cue;
    this.cancelCue();
    cue?.ready();
  }

  stop(): void {
    this.cancelCue();
    this.disabled = true;
    this.worker?.terminate();
    this.worker = null;
    this.pending = null;
    this.wanted.clear();
  }
}
