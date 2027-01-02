// SPDX-License-Identifier: MPL-2.0
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { audioThumbSvg } from '../lib/audio-thumb.ts';
import { audioThumbPool, audioThumbLeads, audioThumbTheme } from '../lib/audio-thumb-colour.ts';
import { loadAudioCovers, resolveAudioLook, type AudioCover } from '../lib/audio-covers.ts';
import { livePalette } from '../lib/live-palette.ts';
import { cachedPeaks, derivePeaks, memoPeaks, MAX_CONCURRENT_DERIVES } from '../lib/audio-peaks.ts';

/**
 * Upgrade every `[data-audio-thumb]` tile under `root` to a real waveform, decoding only
 * what the user actually looks at.
 *
 * Two gates, because decoding is the expensive part and a catalog holds 52 tracks:
 *   - ON SCREEN - an IntersectionObserver, like autoplayLottieThumbs. This is the gate
 *     audio-peaks CANNOT provide: its own queue, once a tile has asked, will eventually
 *     decode everything asked for, so a fast scroll past 52 tiles would still decode 52
 *     songs - just later. Leaving the viewport pulls a tile back OUT of the queue.
 *   - BOUNDED PARALLELISM - MAX_CONCURRENT_DERIVES workers drain that queue, matching
 *     audio-peaks' own ceiling so a grid fills in visibly without ever holding more than
 *     that many decoded files. Cached peaks skip the queue entirely - no decode, nothing
 *     to bound.
 *
 * `destroy()` is mandatory before a re-render or on close: it disconnects the observer and
 * flips `live`, so a decode still in flight resolves into nothing instead of painting into
 * a torn-down grid.
 */
export function mountAudioThumbs(
  root: Element,
  host: unknown,
  lookup: (id: string) => AssetRef | undefined,
  isCurrent: () => boolean,
  resolveSong?: (slot: string) => Promise<AssetRef | undefined>,
): { destroy(): void } {
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-audio-thumb]'));
  let live = true;
  const queue: HTMLElement[] = [];
  const done = new WeakSet<HTMLElement>();
  let workers = 0;

  // Share the palette across the grid. Tiles inherit text ink while the tokens load.
  let pool: string[] = [];
  let covers: Map<string, AudioCover> = new Map();
  /** Tiles this mount has already painted, so a late palette can colour them instead of
   *  leaving the grid half grey. Weak refs: a tile dropped by a re-render must not be
   *  held alive by this list. */
  const painted: WeakRef<HTMLElement>[] = [];

  const repaintPainted = (): void => {
    // splice(0) takes the list and empties it, because paint() records the tile again.
    // Walking a live set while paint() added to it never ended: each repaint appended an
    // entry the walk then reached, so one tile painted before the pool arrived froze the
    // page for good. A tile that has left the page is dropped here.
    for (const ref of painted.splice(0)) {
      const el = ref.deref();
      if (!el?.isConnected) continue;
      const id = el.dataset.audioThumb ?? '';
      const p = id ? memoPeaks(id) : null;
      if (p) paint(el, p);
    }
  };

  const measuredTheme = () => audioThumbTheme(root);
  const savedCovers = els.length ? (async () => {
    try { return loadAudioCovers(await (host as { profile?: HostV1['profile'] }).profile?.get()); }
    catch { return new Map<string, AudioCover>(); }
  })() : undefined;
  let activeTheme: ReturnType<typeof measuredTheme> | undefined;
  const refreshColours = async (): Promise<void> => {
    // The pool is theme-dependent: a colour is judged against the surface it will
    // actually sit on, so the light and dark pools legitimately differ.
    // The app has THREE themes - light, dark and `brand` - so `=== 'dark'` was wrong: it
    // classified a brand theme (usually dark) as light, then chose colours legible on
    // WHITE, i.e. near-black maroons on a dark tile. Measure the real surface instead of
    // inferring it from a name; a future theme then needs no change here.
    const theme = measuredTheme();
    if (!live || theme === activeTheme) return;
    activeTheme = theme;
    // Each view supplies a different host shape. The palette helpers check
    // which of the optional methods they can use.
    const h = host as Parameters<typeof livePalette>[0] & Parameters<typeof audioThumbPool>[1];
    let colours: string[] = [];
    try { colours = audioThumbPool(await livePalette(h), h, theme, await audioThumbLeads(h, theme)); } catch { /* inherit text ink */ }
    const saved = await savedCovers;
    if (!live || activeTheme !== theme) return;
    if (saved) covers = saved;
    pool = colours;
    // Refresh visible waveforms from their measured peaks without another decode.
    repaintPainted();
  };
  if (els.length) void refreshColours();

  const paint = (el: HTMLElement, peaks: Float32Array | number[]): void => {
    if (!live || !isCurrent() || !el.isConnected) return;
    const id = el.dataset.audioThumb ?? '';
    // Colour is the SECOND identity axis: shape alone gives five looks, and catalog
    // music is loudness-maximised enough that two same-shape tiles read alike at 100px.
    // An empty pool (no brand colours, or none legible here) just means no ink.
    // ONE read path: a user's cover wins, the generated look renders everywhere else.
    // `covers` is empty unless the profile carries overrides, so the overwhelmingly
    // common case is untouched.
    const look = resolveAudioLook(id, pool, covers);
    if (look.ink) el.style.setProperty('--audio-thumb-ink', look.ink.hex);
    else el.style.removeProperty('--audio-thumb-ink');
    // MilkDrop covers need a GL context. Show the waveform until a cached
    // image is available so the grid never opens a context per tile.
    el.innerHTML = audioThumbSvg(peaks, {
      shape: look.shape,
      label: String(lookup(id)?.meta?.name ?? id),
    });
    painted.push(new WeakRef(el));
    if (look.viz) void paintBakedCover(el, id, look.viz);
  };

  /** Swap in a MilkDrop cover's baked image, if one has been rendered for this asset,
   *  preset and brand. A pure cache read - never renders, so a grid can never trigger a
   *  GL mount. Missing simply means the waveform underneath stays. */
  const paintBakedCover = async (el: HTMLElement, id: string, presetId: string): Promise<void> => {
    const colours = pool;
    try {
      const { cachedBake, bakeKey, brandKeyFor } = await import('../lib/audio-cover-bake.ts');
      const blob = await cachedBake(bakeKey(id, presetId, brandKeyFor(colours)));
      if (!blob || !live || colours !== pool || !isCurrent() || !el.isConnected) return;
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.alt = '';
      img.decoding = 'async';
      img.className = 'audio-cover-baked';
      // Revoke on load AND on error: an object URL leaked per tile adds up across a grid
      // the user scrolls through repeatedly.
      img.onload = img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
      el.replaceChildren(img);
    } catch { /* no bake, no change - the waveform stands */ }
  };

  const drain = async (): Promise<void> => {
    if (workers >= MAX_CONCURRENT_DERIVES) return;
    workers++;
    try {
      while (live) {
        // Take from the back: the tile the user has just scrolled to matters more than one
        // they passed on the way there.
        const el = queue.pop();
        if (!el) break;
        if (!el.isConnected || done.has(el)) continue;
        const id = el.dataset.audioThumb;
        if (!id) continue;
        done.add(el);
        try {
          // A project slot is editable. Resolve the current recipe only once
          // visible, and key the peaks by the sound, never by the slot.
          const ref = el.dataset.musicSlot && resolveSong ? await resolveSong(el.dataset.musicSlot) : lookup(id);
          if (!ref || !live || !el.isConnected || !isCurrent()) continue;
          el.dataset.audioThumb = ref.id;
          const res = await derivePeaks(host, ref, ref.id);
          if (res) paint(el, res.peaks);
        } catch { /* no peaks: the honest glyph stays, which is the correct answer */ }
      }
    } finally {
      workers--;
    }
  };

  const consider = (el: HTMLElement): void => {
    if (done.has(el)) return;
    const id = el.dataset.audioThumb;
    if (!id) return;
    if (el.dataset.musicSlot && resolveSong) {
      if (!queue.includes(el)) queue.push(el);
      void drain();
      return;
    }
    void cachedPeaks(id, el.dataset.audioFp ?? '').then((hit) => {
      if (!live || done.has(el)) return;
      if (hit) { done.add(el); paint(el, hit.peaks); return; }
      if (!queue.includes(el)) queue.push(el);
      void drain();
    }).catch(() => { /* a stored-peaks read failure just means "derive it" */ });
  };

  if (!els.length || typeof IntersectionObserver !== 'function') {
    // No observer (jsdom, ancient browsers): still never decode a whole grid - read the
    // cache for every tile, but leave uncached ones on the glyph rather than eagerly
    // decoding 52 songs nobody asked for.
    for (const el of els) {
      const id = el.dataset.audioThumb;
      if (!id) continue;
      void cachedPeaks(id, el.dataset.audioFp ?? '').then((hit) => { if (hit && live) { done.add(el); paint(el, hit.peaks); } }).catch(() => {});
    }
    return { destroy() { live = false; } };
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (e.isIntersecting) consider(el);
      else {
        const i = queue.indexOf(el);
        if (i >= 0) queue.splice(i, 1);   // scrolled away before its turn - don't decode it
      }
    }
  }, { rootMargin: '200px' });
  for (const el of els) io.observe(el);
  const themes = new MutationObserver(() => { void refreshColours(); });
  themes.observe(root.ownerDocument.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return {
    destroy() {
      live = false;
      queue.length = 0;
      io.disconnect();
      themes.disconnect();
    },
  };
}
