// SPDX-License-Identifier: MPL-2.0
/**
 * Gallery motion preview player (plan 420).
 *
 * One disposable, muted, bounded player per visible shell. Keeps the static
 * poster layer visible underneath at all times so slow loads, unsupported
 * codecs, failed first frames, blocked autoplay, theme swaps and leaving a
 * card never flash a blank frame.
 *
 * Supports animated templates (`[data-motion-template]`) and bounded media
 * clips (`[data-motion="video" | "raster"]` with `data-motion-src`), while
 * leaving static cards untouched.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { InputValue } from '../../../../engine/src/inputs.ts';
import { catalogVerificationRequired } from '../catalog/integrity.ts';
import { isCatalogResourceURL, verifiedResourceURL } from '../catalog/tool-bytes.ts';
import { subscribePerfUi } from '../feature-flags.ts';
import { t, tRaw } from '../i18n.ts';
import {
  canAutoPlayMotion,
  canExplicitPlayMotion,
  claimActiveMotionPlayer,
  isFineHoverPointer,
  isForegroundRenderBusy,
  isMotionPreviewsEnabled,
  isReducedMotion,
  observeForegroundRenderBusy,
  setMotionPreviewsEnabled,
  subscribeMotionPreviewsEnabled,
  syncMotionPreviewsAttr,
} from '../lib/motion-preview-gate.ts';
import { previewContextSignature } from '../lib/preview-recipe.ts';
import { onStartupMotionResume } from '../lib/startup-motion.ts';
import type { TemplateMotion } from '../lib/template-motion.ts';
import { escape as escapeHtml } from '../utils.ts';

/** Deliberate desktop hover dwell before muted sample playback begins. */
export const HOVER_DWELL_MS = 280;
/** Maximum time to wait for a video or raster first frame before giving up. */
export const FIRST_FRAME_TIMEOUT_MS = 4000;
/** Default bounded playback duration for animated raster previews when unset. */
export const DEFAULT_RASTER_DURATION_MS = 4000;
const TOUCH_SCROLL_SLOP_PX = 10;
const TARGET_FRAME_INTERVAL_MS = 1000 / 30;
const MOTION_CARD_SELECTOR = '[data-motion-template], [data-motion]';

export type MotionPlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'ended';
export type MotionTrigger = 'hover' | 'explicit';

export interface MotionTemplateEntry {
  values: Record<string, InputValue>;
  motion: TemplateMotion;
}

export interface MountedTemplateStage {
  stage: HTMLElement;
  canvas: HTMLElement;
  width: number;
  height: number;
  seek(ms: number): void;
  destroy(): void;
}

export interface GalleryMotionStats {
  activeDecoders: number;
  activeFrames: number;
  activePlayObservers: number;
  playCount: number;
  stopCount: number;
}

export interface GalleryMotionOptions {
  host?: HostV1;
  toolId?: string;
  hoverDwellMs?: number;
  firstFrameTimeoutMs?: number;
  defaultRasterDurationMs?: number;
  loadTemplate?(id: string): Promise<MotionTemplateEntry | null>;
  mountTemplate?(host: HostV1, toolId: string, values: Record<string, InputValue>): Promise<MountedTemplateStage>;
  contextSignature?(): Promise<string>;
  verifyUrl?(url: string): Promise<string>;
  onOpenExample?(href: string, slide: HTMLElement): void;
  now?(): number;
  raf?(cb: FrameRequestCallback): number;
  cancelRaf?(id: number): void;
}

export interface GalleryMotionHandle {
  play(card: HTMLElement, trigger?: MotionTrigger): Promise<void>;
  pause(): void;
  resume(): void;
  replay(): Promise<void>;
  stop(): void;
  sync(): void;
  getState(): MotionPlaybackState;
  getActiveCard(): HTMLElement | null;
  getProgress(): number;
  getStats(): GalleryMotionStats;
  destroy(): void;
}

interface ActiveMediaDriver {
  kind: 'template' | 'video' | 'raster';
  pause(): void;
  resume(): void;
  replay(): void;
  destroy(): void;
}

interface MotionUiNodes {
  controls: HTMLElement;
  toggleBtn: HTMLButtonElement;
  replayBtn: HTMLButtonElement;
  openLink: HTMLAnchorElement;
  progress: HTMLElement;
  progressBar: HTMLElement;
}

function videoMimeFor(src: string): string | null {
  const clean = src.split(/[?#]/, 1)[0] ?? '';
  if (/\.webm$/i.test(clean)) return 'video/webm';
  if (/\.mp4$/i.test(clean)) return 'video/mp4';
  if (/\.mov$/i.test(clean)) return 'video/quicktime';
  return null;
}

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function isMotionCard(el: Element | null): boolean {
  if (!el) return false;
  if (el.hasAttribute('data-motion-template')) return true;
  const kind = el.getAttribute('data-motion');
  return kind === 'video' || kind === 'raster';
}

function containerForMedia(root: HTMLElement, mediaEl: HTMLElement): HTMLElement | null {
  const slide = mediaEl.closest<HTMLElement>('.gcar-slide');
  if (slide && root.contains(slide)) return slide;
  const tile = mediaEl.closest<HTMLElement>('.gtile');
  if (tile && root.contains(tile)) return tile;
  if (mediaEl.tagName === 'IMG' || mediaEl.tagName === 'VIDEO') {
    const parent = mediaEl.parentElement;
    return parent && root.contains(parent) ? parent : null;
  }
  return root.contains(mediaEl) ? mediaEl : null;
}

function findMotionCard(root: HTMLElement, target: EventTarget | null): HTMLElement | null {
  const el = target as Element | null;
  if (!el || typeof el.closest !== 'function') return null;
  const direct = el.closest<HTMLElement>('[data-motion-template]');
  if (direct && root.contains(direct)) return direct;
  const mediaEl = el.closest<HTMLElement>('[data-motion="video"], [data-motion="raster"]');
  if (mediaEl && root.contains(mediaEl)) return containerForMedia(root, mediaEl);
  const slide = el.closest<HTMLElement>('.gcar-slide');
  if (slide && root.contains(slide) && slide.querySelector('[data-motion="video"], [data-motion="raster"]')) return slide;
  const tile = el.closest<HTMLElement>('.gtile');
  if (tile && root.contains(tile)) {
    const active = activeSlideInTile(tile);
    if (active && isSlideMotionCapable(active)) return active;
    if (tile.querySelectorAll('[data-motion="video"], [data-motion="raster"]').length === 1) return tile;
  }
  return null;
}

function activeSlideInTile(tile: HTMLElement): HTMLElement | null {
  const track = tile.querySelector<HTMLElement>('.gcar-track');
  if (!track) return null;
  const slides = [...track.querySelectorAll<HTMLElement>('.gcar-slide')];
  if (!slides.length) return null;
  const idx = track.clientWidth > 0 ? Math.round(track.scrollLeft / track.clientWidth) : 0;
  return slides[Math.max(0, Math.min(slides.length - 1, idx))] ?? slides[0] ?? null;
}

function isSlideMotionCapable(el: HTMLElement): boolean {
  return isMotionCard(el) || Boolean(el.querySelector('[data-motion="video"], [data-motion="raster"]'));
}

function motionSourceOf(card: HTMLElement):
  | { kind: 'template'; templateId: string; durationMs: number; posterMs: number }
  | { kind: 'video' | 'raster'; src: string; durationMs: number; posterEl: HTMLElement }
  | null {
  const templateId = card.dataset.motionTemplate;
  if (templateId) {
    const rawDuration = Number(card.dataset.motionDuration);
    const rawPoster = Number(card.dataset.motionPosterMs);
    return {
      kind: 'template',
      templateId,
      durationMs: Number.isFinite(rawDuration) && rawDuration >= 800 ? rawDuration : 4000,
      posterMs: Number.isFinite(rawPoster) && rawPoster >= 0 ? rawPoster : 0,
    };
  }
  const target = (card.dataset.motion === 'video' || card.dataset.motion === 'raster')
    ? card
    : card.querySelector<HTMLElement>('[data-motion="video"], [data-motion="raster"]');
  if (!target) return null;
  const kind = target.dataset.motion === 'video' ? 'video' : 'raster';
  const src = target.tagName === 'VIDEO' ? (target.getAttribute('src') ?? '') : (target.dataset.motionSrc ?? '');
  if (!src) return null;
  const rawDuration = Number(target.dataset.motionDuration ?? card.dataset.motionDuration);
  return {
    kind,
    src,
    durationMs: Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : DEFAULT_RASTER_DURATION_MS,
    posterEl: target,
  };
}

function mediaHostOf(card: HTMLElement): HTMLElement {
  return card.querySelector<HTMLElement>('.gcar-open')
    ?? card.querySelector<HTMLElement>('.gtile-hero')
    ?? card;
}

function openHrefOf(card: HTMLElement): string {
  const slideLink = card.querySelector<HTMLAnchorElement>('.gcar-open[href]');
  let href = slideLink?.getAttribute('href') ?? '';
  if (!href) {
    const tile = card.closest<HTMLElement>('.gtile');
    href = tile?.querySelector<HTMLAnchorElement>('a.gtile-name[href]')?.getAttribute('href') ?? '';
  }
  if (!href) {
    href = card.querySelector<HTMLAnchorElement>('a[href]')?.getAttribute('href') ?? '#/';
  }
  const tplId = card.dataset.motionTemplate;
  if (tplId && !href.includes('template=') && /^#\/tool\/[^?#]+$/.test(href)) {
    return `${href}?template=${encodeURIComponent(tplId)}`;
  }
  return href;
}

function exampleLabelOf(card: HTMLElement): string {
  const label = card.querySelector('.gcar-motion-label')?.textContent?.trim()
    || card.querySelector<HTMLElement>('.gcar-open')?.getAttribute('title')?.trim()
    || card.closest('.gtile')?.querySelector('.gtile-name')?.textContent?.trim()
    || '';
  return label;
}

function isCompactLayout(card: HTMLElement): boolean {
  const layout = card.closest<HTMLElement>('[data-browse-layout]')?.dataset.browseLayout;
  return layout === 'card' || layout === 'list';
}

function cardHiddenOrFiltered(card: HTMLElement): boolean {
  if (card.hidden || card.inert || isCompactLayout(card)) return true;
  const tile = card.closest<HTMLElement>('.gtile');
  if (tile && (tile.hidden || tile.classList.contains('is-filtered'))) return true;
  return false;
}

/**
 * Independent kill-switch checkbox markup for the Gallery View options popover.
 * Disabling motion previews stops playback without affecting Plan 419 posters.
 */
export function galleryMotionToggleHtml(): string {
  const checked = isMotionPreviewsEnabled() ? ' checked' : '';
  return `<label class="filter-pop-check">`
    + `<input type="checkbox" class="field-check" data-gallery-motion-toggle${checked}>`
    + `<span>${escapeHtml(t('Motion previews'))}</span></label>`;
}

/** Wire the View options motion-preview checkbox inside `root`. */
export function wireGalleryMotionToggle(root: HTMLElement): () => void {
  const doc = root.ownerDocument;
  syncMotionPreviewsAttr(doc);
  const input = root.querySelector<HTMLInputElement>('[data-gallery-motion-toggle]');
  if (!input) return () => {};
  input.checked = isMotionPreviewsEnabled(doc);
  const onChange = (): void => {
    setMotionPreviewsEnabled(input.checked, doc);
  };
  const unsubscribe = subscribeMotionPreviewsEnabled(enabled => {
    input.checked = enabled;
  });
  input.addEventListener('change', onChange);
  return () => {
    input.removeEventListener('change', onChange);
    unsubscribe();
  };
}

/**
 * Arm the Plan 420 motion preview player across `root` (a gallery grid or
 * preview surface). Enforces one active player per visible shell, deliberate
 * hover dwell on desktop mouse, explicit Play on touch/keyboard, and full
 * teardown on leave, scroll away, tab hide, reduced-motion change, theme swap,
 * unmount, or foreground render pressure.
 */
export function armGalleryMotion(root: HTMLElement, opts: GalleryMotionOptions = {}): GalleryMotionHandle {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const hoverDwellMs = opts.hoverDwellMs ?? HOVER_DWELL_MS;
  const firstFrameTimeoutMs = opts.firstFrameTimeoutMs ?? FIRST_FRAME_TIMEOUT_MS;
  const defaultRasterDurationMs = opts.defaultRasterDurationMs ?? DEFAULT_RASTER_DURATION_MS;
  const toolId = opts.toolId ?? 'design';
  const now = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const scheduleFrame = opts.raf ?? (cb => (win?.requestAnimationFrame ?? requestAnimationFrame)(cb));
  const cancelFrame = opts.cancelRaf ?? (id => (win?.cancelAnimationFrame ?? cancelAnimationFrame)(id));

  let disposed = false;
  let epoch = 0;
  let state: MotionPlaybackState = 'idle';
  let activeCard: HTMLElement | null = null;
  let activeTrigger: MotionTrigger | null = null;
  let activeDriver: ActiveMediaDriver | null = null;
  let activeUi: MotionUiNodes | null = null;
  let activeLayer: HTMLElement | null = null;
  let activeProgress = 0;
  let releaseSingleton: (() => void) | null = null;
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  let hoverCard: HTMLElement | null = null;
  let visibleObserver: IntersectionObserver | undefined;
  let activeTrack: HTMLElement | null = null;
  let activeTrackScroll: (() => void) | undefined;
  let activeSignature = '';
  let activeDecoders = 0;
  let activeFrames = 0;
  let activePlayObservers = 0;
  let playCount = 0;
  let stopCount = 0;
  let touchStart: { x: number; y: number } | null = null;
  let touchScrolled = false;

  const injectedButtons = new Set<HTMLButtonElement>();

  syncMotionPreviewsAttr(doc);

  const clearHoverTimer = (): void => {
    if (hoverTimer !== undefined) {
      clearTimeout(hoverTimer);
      hoverTimer = undefined;
    }
    hoverCard = null;
  };

  const setStatusNote = (card: HTMLElement, message: string | null): void => {
    const playBtn = card.querySelector<HTMLButtonElement>('[data-motion-play]');
    if (playBtn) {
      if (message) playBtn.title = message;
      else playBtn.removeAttribute('title');
    }
    const existing = card.querySelector<HTMLElement>('.gcar-motion-status');
    if (!message) {
      existing?.remove();
      return;
    }
    const note = existing ?? doc.createElement('span');
    note.className = 'gcar-motion-status visually-hidden';
    note.setAttribute('role', 'status');
    note.setAttribute('aria-live', 'polite');
    note.textContent = message;
    if (!existing) card.append(note);
  };

  const updateProgressUi = (fraction: number): void => {
    activeProgress = clampProgress(fraction);
    if (!activeUi) return;
    const pct = Math.round(activeProgress * 100);
    activeUi.progress.setAttribute('aria-valuenow', String(pct));
    activeUi.progressBar.style.width = `${pct}%`;
  };

  const syncControlUi = (): void => {
    if (!activeUi || !activeCard) return;
    const isPlayingOrLoading = state === 'playing' || state === 'loading';
    activeUi.toggleBtn.dataset.motionAction = isPlayingOrLoading ? 'pause' : 'play';
    activeUi.toggleBtn.textContent = isPlayingOrLoading ? t('Pause') : t('Play preview');
    activeUi.toggleBtn.setAttribute('aria-pressed', String(isPlayingOrLoading));
    activeUi.replayBtn.hidden = state === 'loading';
    activeUi.openLink.href = openHrefOf(activeCard);
    activeCard.dataset.motionState = state;
  };

  const mountActiveUi = (card: HTMLElement, restoreFocusOnStop: boolean): MotionUiNodes => {
    const restBtn = card.querySelector<HTMLButtonElement>('[data-motion-play]');
    if (restBtn) {
      restBtn.hidden = true;
      restBtn.setAttribute('aria-pressed', 'true');
    }
    const progress = doc.createElement('div');
    progress.className = 'gcar-motion-progress';
    progress.dataset.progressKind = 'playback';
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-label', t('Preview playback progress'));
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    progress.setAttribute('aria-valuenow', '0');

    const progressBar = doc.createElement('span');
    progressBar.className = 'gcar-motion-progress-bar';
    progressBar.style.width = '0%';
    progress.append(progressBar);

    const controls = doc.createElement('div');
    controls.className = 'gcar-motion-controls';
    controls.dataset.motionControls = 'true';
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', t('Preview playback controls'));

    const toggleBtn = doc.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn btn--sm gcar-motion-btn';
    toggleBtn.dataset.motionAction = 'pause';
    toggleBtn.setAttribute('aria-pressed', 'true');
    toggleBtn.textContent = t('Pause');

    const replayBtn = doc.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'btn btn--sm gcar-motion-btn';
    replayBtn.dataset.motionAction = 'replay';
    replayBtn.textContent = t('Replay');

    const openLink = doc.createElement('a');
    openLink.className = 'btn btn--sm gcar-motion-open';
    openLink.dataset.motionAction = 'open';
    openLink.href = openHrefOf(card);
    openLink.textContent = t('Open this example');

    controls.append(toggleBtn, replayBtn, openLink);
    card.append(progress, controls);

    if (restoreFocusOnStop && doc.activeElement === restBtn) {
      toggleBtn.focus({ preventScroll: true });
    }
    return { controls, toggleBtn, replayBtn, openLink, progress, progressBar };
  };

  const detachTrackScroll = (): void => {
    if (activeTrack && activeTrackScroll) {
      activeTrack.removeEventListener('scroll', activeTrackScroll);
    }
    activeTrack = null;
    activeTrackScroll = undefined;
  };

  const stop = (restoreFocus = false): void => {
    clearHoverTimer();
    const hadActive = activeCard !== null || activeDriver !== null || state !== 'idle';
    epoch++;
    if (visibleObserver) {
      visibleObserver.disconnect();
      visibleObserver = undefined;
      activePlayObservers = Math.max(0, activePlayObservers - 1);
    }
    detachTrackScroll();

    const card = activeCard;
    const focusInsideControls = restoreFocus && Boolean(card && activeUi?.controls.contains(doc.activeElement));

    if (activeDriver) {
      const driver = activeDriver;
      activeDriver = null;
      try { driver.destroy(); } catch { /* best-effort release */ }
    }
    if (activeLayer) {
      activeLayer.remove();
      activeLayer = null;
    }
    if (activeUi) {
      activeUi.controls.remove();
      activeUi.progress.remove();
      activeUi = null;
    }
    if (card) {
      card.removeAttribute('data-motion-playing');
      card.removeAttribute('data-motion-state');
      const restBtn = card.querySelector<HTMLButtonElement>('[data-motion-play]');
      if (restBtn) {
        restBtn.hidden = false;
        restBtn.setAttribute('aria-pressed', 'false');
        restBtn.textContent = t('Play preview');
        if (focusInsideControls) restBtn.focus({ preventScroll: true });
      }
    }
    activeCard = null;
    activeTrigger = null;
    activeProgress = 0;
    activeSignature = '';
    state = 'idle';

    const release = releaseSingleton;
    releaseSingleton = null;
    release?.();
    if (hadActive) stopCount++;
  };

  const ensureButtons = (): void => {
    if (disposed) return;
    const candidates = root.querySelectorAll<HTMLElement>(MOTION_CARD_SELECTOR);
    const seenCards = new Set<HTMLElement>();
    for (const el of candidates) {
      const card = el.matches('[data-motion-template]')
        ? el
        : containerForMedia(root, el);
      if (!card || !root.contains(card) || seenCards.has(card)) continue;
      seenCards.add(card);
      if (card.querySelector('[data-motion-play]')) continue;
      // Place Play preview as a sibling of the link/media box, never nested inside <a> or <button>.
      const container = (card.tagName === 'A' || card.tagName === 'BUTTON')
        ? card.parentElement
        : card;
      if (!container || !root.contains(container)) continue;
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--sm gcar-motion-play';
      btn.dataset.motionPlay = '';
      btn.dataset.motionInjected = 'true';
      btn.setAttribute('aria-pressed', 'false');
      const label = exampleLabelOf(card);
      btn.setAttribute('aria-label', label ? tRaw('Play preview: {name}', { name: label }) : t('Play preview'));
      btn.textContent = t('Play preview');
      container.append(btn);
      injectedButtons.add(btn);
    }
  };

  const contextSig = async (): Promise<string> => {
    if (opts.contextSignature) return opts.contextSignature();
    if (opts.host) return previewContextSignature(opts.host);
    return doc.documentElement.dataset.theme ?? '';
  };

  const watchCardVisibility = (card: HTMLElement): void => {
    const IO = win?.IntersectionObserver ?? (typeof IntersectionObserver === 'function' ? IntersectionObserver : undefined);
    if (typeof IO === 'function') {
      visibleObserver = new IO(entries => {
        if (entries.some(entry => !entry.isIntersecting)) stop();
      });
      visibleObserver.observe(mediaHostOf(card));
      activePlayObservers++;
    }
    const track = card.closest<HTMLElement>('.gcar-track');
    if (track) {
      const slides = [...track.querySelectorAll<HTMLElement>('.gcar-slide')];
      const slideIdx = slides.indexOf(card);
      if (slideIdx >= 0) {
        const onTrackScroll = (): void => {
          if (!track.clientWidth) return;
          const centred = Math.round(track.scrollLeft / track.clientWidth);
          if (centred !== slideIdx) stop();
        };
        activeTrack = track;
        activeTrackScroll = onTrackScroll;
        track.addEventListener('scroll', onTrackScroll, { passive: true });
      }
    }
  };

  const isTicketLive = (ticket: number, card: HTMLElement, trigger: MotionTrigger): boolean => {
    if (disposed || epoch !== ticket || !root.isConnected || !card.isConnected) return false;
    if (cardHiddenOrFiltered(card)) return false;
    if (trigger === 'hover') return canAutoPlayMotion(doc, win?.navigator);
    return canExplicitPlayMotion(doc);
  };

  const startTemplateDriver = async (
    card: HTMLElement,
    ticket: number,
    trigger: MotionTrigger,
    templateId: string,
    fallbackDurationMs: number,
  ): Promise<void> => {
    if (!opts.host || !opts.loadTemplate) {
      stop();
      return;
    }
    let signature = '';
    let entry: MotionTemplateEntry | null = null;
    let mounted: MountedTemplateStage | undefined;
    try {
      signature = await contextSig();
      if (!isTicketLive(ticket, card, trigger)) {
        if (epoch === ticket) stop();
        return;
      }
      entry = await opts.loadTemplate(templateId);
      if (!entry || !isTicketLive(ticket, card, trigger)) {
        if (epoch === ticket) stop();
        return;
      }
      const mountFn = opts.mountTemplate
        ?? (await import('../pro/render-export.ts')).mountTemplateMotion;
      if (!isTicketLive(ticket, card, trigger)) {
        if (epoch === ticket) stop();
        return;
      }
      mounted = await mountFn(opts.host, toolId, entry.values);
      const afterSig = await contextSig();
      if (!isTicketLive(ticket, card, trigger) || signature !== afterSig) {
        mounted.destroy();
        mounted = undefined;
        if (epoch === ticket) stop();
        return;
      }
    } catch {
      if (mounted) {
        try { mounted.destroy(); } catch { /* best-effort release */ }
        mounted = undefined;
      }
      if (epoch === ticket) {
        stop();
        setStatusNote(card, t('Preview could not load. Open the example directly.'));
      }
      return;
    }

    activeSignature = signature;
    activeDecoders++;
    let destroyed = false;
    let frameId = 0;
    let resizeObs: ResizeObserver | undefined;
    const durationMs = entry.motion.durationMs || fallbackDurationMs;
    let elapsedMs = 0;
    let lastTick = 0;
    let lastDraw = -Infinity;

    const layer = doc.createElement('div');
    layer.className = 'gcar-motion-layer';
    layer.dataset.motionReady = 'false';
    mounted.stage.classList.add('template-motion-stage');
    mounted.stage.style.cssText = 'position:absolute;inset:0;overflow:hidden;contain:paint;pointer-events:none;';
    mounted.canvas.style.transformOrigin = '0 0';
    layer.append(mounted.stage);

    const hostBox = mediaHostOf(card);
    hostBox.append(layer);
    activeLayer = layer;

    const fit = (): void => {
      if (destroyed || !mounted) return;
      const w = hostBox.clientWidth || mounted.width;
      const h = hostBox.clientHeight || mounted.height;
      const scale = Math.min(w / mounted.width, h / mounted.height);
      mounted.canvas.style.transform =
        `translate(${(w - mounted.width * scale) / 2}px,${(h - mounted.height * scale) / 2}px) scale(${scale})`;
    };

    const stopLoop = (): void => {
      if (frameId) {
        cancelFrame(frameId);
        frameId = 0;
        activeFrames = Math.max(0, activeFrames - 1);
      }
    };

    const destroyDriver = (): void => {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      if (resizeObs) {
        resizeObs.disconnect();
        resizeObs = undefined;
        activePlayObservers = Math.max(0, activePlayObservers - 1);
      }
      mounted?.destroy();
      activeDecoders = Math.max(0, activeDecoders - 1);
    };

    try {
      fit();
      mounted.seek(0);
    } catch {
      destroyDriver();
      if (epoch === ticket) {
        stop();
        setStatusNote(card, t('Preview could not load. Open the example directly.'));
      }
      return;
    }

    const RO = win?.ResizeObserver ?? (typeof ResizeObserver === 'function' ? ResizeObserver : undefined);
    if (typeof RO === 'function') {
      resizeObs = new RO(fit);
      resizeObs.observe(hostBox);
      activePlayObservers++;
    }

    const tick = (ts: number): void => {
      frameId = 0;
      activeFrames = Math.max(0, activeFrames - 1);
      if (destroyed || state !== 'playing' || !isTicketLive(ticket, card, trigger)) {
        if (!destroyed && epoch === ticket && state === 'playing') stop();
        return;
      }
      const delta = lastTick ? Math.max(0, ts - lastTick) : 0;
      lastTick = ts;
      elapsedMs = Math.min(durationMs, elapsedMs + delta);
      if (ts - lastDraw >= TARGET_FRAME_INTERVAL_MS || elapsedMs >= durationMs) {
        try {
          mounted?.seek(elapsedMs);
        } catch {
          stop();
          return;
        }
        lastDraw = ts;
        updateProgressUi(elapsedMs / durationMs);
      }
      if (elapsedMs >= durationMs) {
        state = 'ended';
        syncControlUi();
        return;
      }
      activeFrames++;
      frameId = scheduleFrame(tick);
    };

    const startLoop = (): void => {
      stopLoop();
      lastTick = now();
      lastDraw = -Infinity;
      state = 'playing';
      syncControlUi();
      activeFrames++;
      frameId = scheduleFrame(tick);
    };

    activeDriver = {
      kind: 'template',
      pause() {
        stopLoop();
        state = 'paused';
        syncControlUi();
      },
      resume() {
        if (destroyed) return;
        if (elapsedMs >= durationMs) elapsedMs = 0;
        startLoop();
      },
      replay() {
        if (destroyed) return;
        elapsedMs = 0;
        try { mounted?.seek(0); } catch { stop(); return; }
        updateProgressUi(0);
        startLoop();
      },
      destroy: destroyDriver,
    };

    layer.dataset.motionReady = 'true';
    updateProgressUi(0);
    watchCardVisibility(card);
    startLoop();
  };

  const resolveClipUrl = async (rawUrl: string): Promise<string> => {
    if (opts.verifyUrl && isCatalogResourceURL(rawUrl)) return opts.verifyUrl(rawUrl);
    if (catalogVerificationRequired() && isCatalogResourceURL(rawUrl)) return verifiedResourceURL(rawUrl);
    return rawUrl;
  };

  const startVideoDriver = async (
    card: HTMLElement,
    ticket: number,
    trigger: MotionTrigger,
    rawSrc: string,
    fallbackDurationMs: number,
  ): Promise<void> => {
    let resolvedSrc = rawSrc;
    try {
      resolvedSrc = await resolveClipUrl(rawSrc);
    } catch {
      if (epoch === ticket) {
        stop();
        setStatusNote(card, t('Preview unavailable. Open the example directly.'));
      }
      return;
    }
    if (!isTicketLive(ticket, card, trigger)) {
      if (epoch === ticket) stop();
      return;
    }

    const video = doc.createElement('video');
    const mime = videoMimeFor(rawSrc);
    if (mime && typeof video.canPlayType === 'function' && video.canPlayType(mime) === '') {
      stop();
      setStatusNote(card, t('Video preview is not supported in this browser.'));
      return;
    }

    video.className = 'gcar-motion-video';
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
    video.playsInline = true;
    video.loop = false;
    video.preload = 'auto';
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-hidden', 'true');

    const layer = doc.createElement('div');
    layer.className = 'gcar-motion-layer';
    layer.dataset.motionReady = 'false';
    layer.append(video);

    const hostBox = mediaHostOf(card);
    hostBox.append(layer);
    activeLayer = layer;
    activeDecoders++;

    let destroyed = false;
    let firstFrameReady = false;
    let firstFrameTimer: ReturnType<typeof setTimeout> | undefined;

    const clearFrameTimer = (): void => {
      if (firstFrameTimer !== undefined) {
        clearTimeout(firstFrameTimer);
        firstFrameTimer = undefined;
      }
    };

    const markReady = (): void => {
      if (destroyed || firstFrameReady || epoch !== ticket) return;
      firstFrameReady = true;
      clearFrameTimer();
      layer.dataset.motionReady = 'true';
      if (state === 'loading') {
        state = 'playing';
        syncControlUi();
      }
    };

    const onLoadedData = (): void => markReady();
    const onPlaying = (): void => markReady();
    const onTimeUpdate = (): void => {
      if (destroyed || epoch !== ticket) return;
      const totalSec = Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : fallbackDurationMs / 1000;
      if (totalSec > 0) updateProgressUi((video.currentTime || 0) / totalSec);
    };
    const onEnded = (): void => {
      if (destroyed || epoch !== ticket) return;
      updateProgressUi(1);
      state = 'ended';
      syncControlUi();
    };
    const onError = (): void => {
      if (destroyed || epoch !== ticket) return;
      stop();
      setStatusNote(card, t('Preview could not load. Open the example directly.'));
    };

    video.addEventListener('loadeddata', onLoadedData);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);

    const destroyDriver = (): void => {
      if (destroyed) return;
      destroyed = true;
      clearFrameTimer();
      video.removeEventListener('loadeddata', onLoadedData);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
      try { video.pause(); } catch { /* ignore */ }
      video.removeAttribute('src');
      try { video.load(); } catch { /* jsdom may not implement load */ }
      activeDecoders = Math.max(0, activeDecoders - 1);
    };

    const invokePlay = (): void => {
      video.muted = true;
      video.volume = 0;
      try {
        const result = video.play();
        if (result && typeof result.then === 'function') {
          void result.then(() => {
            if (!destroyed && epoch === ticket && video.readyState >= 2) markReady();
          }).catch(() => {
            if (!destroyed && epoch === ticket) {
              stop();
              setStatusNote(card, t('Playback was blocked. Select Play preview to try again.'));
            }
          });
        } else if (video.readyState >= 2) {
          markReady();
        }
      } catch {
        if (!destroyed && epoch === ticket) {
          stop();
          setStatusNote(card, t('Playback was blocked. Select Play preview to try again.'));
        }
      }
    };

    activeDriver = {
      kind: 'video',
      pause() {
        if (destroyed) return;
        try { video.pause(); } catch { /* ignore */ }
        state = 'paused';
        syncControlUi();
      },
      resume() {
        if (destroyed) return;
        if (state === 'ended') {
          try { video.currentTime = 0; } catch { /* ignore */ }
          updateProgressUi(0);
        }
        state = firstFrameReady ? 'playing' : 'loading';
        syncControlUi();
        invokePlay();
      },
      replay() {
        if (destroyed) return;
        try { video.currentTime = 0; } catch { /* ignore */ }
        updateProgressUi(0);
        state = firstFrameReady ? 'playing' : 'loading';
        syncControlUi();
        invokePlay();
      },
      destroy: destroyDriver,
    };

    watchCardVisibility(card);
    firstFrameTimer = setTimeout(() => {
      if (!destroyed && !firstFrameReady && epoch === ticket) {
        stop();
        setStatusNote(card, t('Preview timed out. Open the example directly.'));
      }
    }, firstFrameTimeoutMs);
    (firstFrameTimer as { unref?: () => void }).unref?.();

    video.src = resolvedSrc;
    invokePlay();
  };

  const startRasterDriver = async (
    card: HTMLElement,
    ticket: number,
    trigger: MotionTrigger,
    rawSrc: string,
    durationMs: number,
  ): Promise<void> => {
    let resolvedSrc = rawSrc;
    try {
      resolvedSrc = await resolveClipUrl(rawSrc);
    } catch {
      if (epoch === ticket) {
        stop();
        setStatusNote(card, t('Preview unavailable. Open the example directly.'));
      }
      return;
    }
    if (!isTicketLive(ticket, card, trigger)) {
      if (epoch === ticket) stop();
      return;
    }

    const img = doc.createElement('img');
    img.className = 'gcar-motion-raster';
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.decoding = 'async';

    const layer = doc.createElement('div');
    layer.className = 'gcar-motion-layer';
    layer.dataset.motionReady = 'false';
    layer.append(img);
    mediaHostOf(card).append(layer);
    activeLayer = layer;
    activeDecoders++;

    let destroyed = false;
    let frameId = 0;
    let elapsedMs = 0;
    let lastTick = 0;
    let runSeq = 0;
    const boundedMs = durationMs || defaultRasterDurationMs;
    let firstFrameTimer: ReturnType<typeof setTimeout> | undefined;

    const clearFrameTimer = (): void => {
      if (firstFrameTimer !== undefined) {
        clearTimeout(firstFrameTimer);
        firstFrameTimer = undefined;
      }
    };

    const stopLoop = (): void => {
      if (frameId) {
        cancelFrame(frameId);
        frameId = 0;
        activeFrames = Math.max(0, activeFrames - 1);
      }
    };

    const freezeRaster = (): void => {
      runSeq++;
      clearFrameTimer();
      stopLoop();
      layer.dataset.motionReady = 'false';
      img.removeAttribute('src');
    };

    const destroyDriver = (): void => {
      if (destroyed) return;
      destroyed = true;
      freezeRaster();
      activeDecoders = Math.max(0, activeDecoders - 1);
    };

    const tick = (ts: number): void => {
      frameId = 0;
      activeFrames = Math.max(0, activeFrames - 1);
      if (destroyed || state !== 'playing' || !isTicketLive(ticket, card, trigger)) {
        if (!destroyed && epoch === ticket && state === 'playing') stop();
        return;
      }
      const delta = lastTick ? Math.max(0, ts - lastTick) : 0;
      lastTick = ts;
      elapsedMs = Math.min(boundedMs, elapsedMs + delta);
      updateProgressUi(elapsedMs / boundedMs);
      if (elapsedMs >= boundedMs) {
        freezeRaster();
        state = 'ended';
        syncControlUi();
        return;
      }
      activeFrames++;
      frameId = scheduleFrame(tick);
    };

    const startLoop = (): void => {
      stopLoop();
      layer.dataset.motionReady = 'true';
      lastTick = now();
      state = 'playing';
      syncControlUi();
      activeFrames++;
      frameId = scheduleFrame(tick);
    };

    const loadAndReveal = async (): Promise<void> => {
      const seq = ++runSeq;
      stopLoop();
      clearFrameTimer();
      layer.dataset.motionReady = 'false';
      state = 'loading';
      syncControlUi();

      let ready = false;
      firstFrameTimer = setTimeout(() => {
        if (!destroyed && !ready && seq === runSeq && epoch === ticket) {
          stop();
          setStatusNote(card, t('Preview timed out. Open the example directly.'));
        }
      }, firstFrameTimeoutMs);
      (firstFrameTimer as { unref?: () => void }).unref?.();

      img.removeAttribute('src');
      img.src = resolvedSrc;
      try {
        if (typeof img.decode === 'function') await img.decode();
        ready = true;
        if (seq !== runSeq || destroyed || !isTicketLive(ticket, card, trigger)) {
          clearFrameTimer();
          if (!destroyed && seq === runSeq && epoch === ticket) stop();
          return;
        }
        clearFrameTimer();
        startLoop();
      } catch {
        clearFrameTimer();
        if (!destroyed && seq === runSeq && epoch === ticket) {
          stop();
          setStatusNote(card, t('Preview could not load. Open the example directly.'));
        }
      }
    };

    activeDriver = {
      kind: 'raster',
      pause() {
        freezeRaster();
        state = 'paused';
        syncControlUi();
      },
      resume() {
        if (destroyed) return;
        elapsedMs = 0;
        updateProgressUi(0);
        void loadAndReveal();
      },
      replay() {
        if (destroyed) return;
        elapsedMs = 0;
        updateProgressUi(0);
        void loadAndReveal();
      },
      destroy: destroyDriver,
    };

    watchCardVisibility(card);
    await loadAndReveal();
  };

  const play = async (card: HTMLElement, trigger: MotionTrigger = 'explicit'): Promise<void> => {
    if (disposed || !root.contains(card) || !card.isConnected || cardHiddenOrFiltered(card)) return;
    const source = motionSourceOf(card);
    if (!source) return;
    if (trigger === 'hover' && !canAutoPlayMotion(doc, win?.navigator)) return;
    if (trigger === 'explicit' && !canExplicitPlayMotion(doc)) return;
    if (card === activeCard && (state === 'playing' || state === 'loading')) return;

    clearHoverTimer();
    stop();
    releaseSingleton = claimActiveMotionPlayer(() => stop());

    const ticket = epoch;
    activeCard = card;
    activeTrigger = trigger;
    state = 'loading';
    playCount++;
    card.dataset.motionPlaying = 'true';
    card.dataset.motionState = 'loading';
    setStatusNote(card, null);
    activeUi = mountActiveUi(card, trigger === 'explicit');
    syncControlUi();

    if (source.kind === 'template') {
      await startTemplateDriver(card, ticket, trigger, source.templateId, source.durationMs);
      return;
    }
    if (source.kind === 'video') {
      await startVideoDriver(card, ticket, trigger, source.src, source.durationMs);
      return;
    }
    await startRasterDriver(card, ticket, trigger, source.src, source.durationMs);
  };

  const pause = (): void => {
    if (state === 'loading') {
      stop(true);
      return;
    }
    if (state === 'playing' && activeDriver) activeDriver.pause();
  };

  const resume = (): void => {
    if ((state === 'paused' || state === 'ended') && activeDriver) {
      if (!canExplicitPlayMotion(doc)) {
        stop(true);
        return;
      }
      activeDriver.resume();
    }
  };

  const replay = async (): Promise<void> => {
    if (!activeCard) return;
    if (!canExplicitPlayMotion(doc)) {
      stop(true);
      return;
    }
    if (activeDriver) {
      activeDriver.replay();
      return;
    }
    await play(activeCard, 'explicit');
  };

  // ── Event wiring (attached once per arm, removed cleanly on destroy) ───────

  const onPointerOver = (event: Event): void => {
    const pe = event as PointerEvent;
    if (pe.pointerType && pe.pointerType !== 'mouse') return;
    if (!isFineHoverPointer(win) || !canAutoPlayMotion(doc, win?.navigator)) return;
    const card = findMotionCard(root, event.target);
    if (!card || card === activeCard || cardHiddenOrFiltered(card)) {
      if (!card || cardHiddenOrFiltered(card)) clearHoverTimer();
      return;
    }
    if (card === hoverCard) return;
    clearHoverTimer();
    hoverCard = card;
    hoverTimer = setTimeout(() => {
      hoverTimer = undefined;
      const target = hoverCard;
      hoverCard = null;
      if (target && !disposed && target.isConnected && root.contains(target) && canAutoPlayMotion(doc, win?.navigator)) {
        void play(target, 'hover');
      }
    }, hoverDwellMs);
    (hoverTimer as { unref?: () => void }).unref?.();
  };

  const onPointerOut = (event: Event): void => {
    const pe = event as PointerEvent;
    const next = pe.relatedTarget as Node | null;
    if (hoverCard && (!next || !hoverCard.contains(next))) {
      clearHoverTimer();
    }
    if (!activeCard) return;
    // Touch lifts fire synthetic pointerout; explicit touch playback stops on Pause, scroll, or another tile.
    if (pe.pointerType === 'touch' && activeTrigger === 'explicit') return;
    if (!next || !activeCard.contains(next)) stop();
  };

  const onTouchStart = (event: Event): void => {
    const te = event as TouchEvent;
    const touch = te.touches?.[0];
    touchScrolled = false;
    touchStart = touch ? { x: touch.clientX, y: touch.clientY } : null;
    clearHoverTimer();
  };

  const onTouchMove = (event: Event): void => {
    if (!touchStart) return;
    const te = event as TouchEvent;
    const touch = te.touches?.[0];
    if (!touch) return;
    if (Math.hypot(touch.clientX - touchStart.x, touch.clientY - touchStart.y) > TOUCH_SCROLL_SLOP_PX) {
      touchScrolled = true;
      clearHoverTimer();
    }
  };

  const onTouchEnd = (): void => {
    touchStart = null;
  };

  const onClickCapture = (event: Event): void => {
    const target = event.target as Element | null;
    if (!target || typeof target.closest !== 'function') return;

    const actionEl = target.closest<HTMLElement>('[data-motion-action]');
    if (actionEl && root.contains(actionEl)) {
      const action = actionEl.dataset.motionAction;
      if (action === 'open') {
        const me = event as MouseEvent;
        const slide = activeCard;
        const href = slide ? openHrefOf(slide) : ((actionEl as HTMLAnchorElement).getAttribute('href') ?? '#/');
        (actionEl as HTMLAnchorElement).href = href;
        const modified = me.button !== 0 || me.metaKey || me.ctrlKey || me.shiftKey || me.altKey;
        if (!modified && opts.onOpenExample && slide) {
          event.preventDefault();
          event.stopPropagation();
          stop();
          opts.onOpenExample(href, slide);
        } else {
          // Leave the anchor connected through click bubbling so delegated gallery handlers
          // or native modified-click navigation resolve the exact example before teardown.
          queueMicrotask(() => { if (activeCard === slide) stop(); });
        }
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (action === 'pause') pause();
      else if (action === 'play') resume();
      else if (action === 'replay') void replay();
      return;
    }

    const playBtn = target.closest<HTMLElement>('[data-motion-play]');
    if (!playBtn || !root.contains(playBtn)) return;
    event.preventDefault();
    event.stopPropagation();
    if (touchScrolled) {
      touchScrolled = false;
      return;
    }
    const card = findMotionCard(root, playBtn);
    if (!card) return;
    if (card === activeCard && (state === 'playing' || state === 'loading')) stop(true);
    else void play(card, 'explicit');
  };

  const onFocusOut = (event: Event): void => {
    if (!activeCard) return;
    const next = (event as FocusEvent).relatedTarget as Node | null;
    if (next && !activeCard.contains(next)) stop();
  };

  const onKeyDown = (event: Event): void => {
    const ke = event as KeyboardEvent;
    if (ke.key === 'Escape' && activeCard) {
      ke.preventDefault();
      ke.stopPropagation();
      stop(true);
    }
  };

  const onVisibilityChange = (): void => {
    if (doc.hidden || doc.visibilityState === 'hidden') stop();
  };

  const onReducedMotionChange = (): void => {
    if (isReducedMotion(doc)) stop();
  };

  const mm = win?.matchMedia ?? (typeof matchMedia === 'function' ? matchMedia : undefined);
  const reducedMql = typeof mm === 'function' ? mm('(prefers-reduced-motion: reduce)') : null;
  reducedMql?.addEventListener?.('change', onReducedMotionChange);

  const unsubPerf = subscribePerfUi(on => { if (on) stop(); });
  const unsubToggle = subscribeMotionPreviewsEnabled(enabled => { if (!enabled) stop(); });
  const unsubBusy = observeForegroundRenderBusy(() => {
    if (isForegroundRenderBusy()) stop();
  });
  const unholdStartup = onStartupMotionResume(() => {
    if (!canAutoPlayMotion(doc, win?.navigator) || activeCard) return;
    if (!isFineHoverPointer(win)) return;
    const hovered = [...root.querySelectorAll<HTMLElement>(MOTION_CARD_SELECTOR)].find(el => {
      try { return el.matches(':hover'); } catch { return false; }
    });
    if (hovered) void play(hovered, 'hover');
  });

  const MO = win?.MutationObserver ?? (typeof MutationObserver === 'function' ? MutationObserver : undefined);
  let docObserver: MutationObserver | undefined;
  let treeObserver: MutationObserver | undefined;
  if (typeof MO === 'function') {
    docObserver = new MO(records => {
      if (!activeCard && hoverTimer === undefined) return;
      for (const record of records) {
        if (record.attributeName === 'data-theme') {
          stop();
          return;
        }
        if (record.attributeName === 'data-a11y-motion' && isReducedMotion(doc)) {
          stop();
          return;
        }
        if (record.attributeName === 'data-a11y-previews' && doc.documentElement.dataset.a11yPreviews === 'hidden') {
          stop();
          return;
        }
        if (record.attributeName === 'data-motion-previews' && !isMotionPreviewsEnabled(doc)) {
          stop();
          return;
        }
        if (record.attributeName === 'style' && activeCard && activeSignature) {
          const ticket = epoch;
          void contextSig().then(sig => {
            if (ticket === epoch && sig !== activeSignature) stop();
          }).catch(() => stop());
        }
      }
    });
    docObserver.observe(doc.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style', 'data-a11y-motion', 'data-a11y-previews', 'data-motion-previews'],
    });

    if (doc.body) {
      treeObserver = new MO(() => {
        if (!root.isConnected) {
          destroy();
          return;
        }
        if (activeCard && (!activeCard.isConnected || cardHiddenOrFiltered(activeCard))) stop();
      });
      treeObserver.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden', 'class', 'data-browse-layout'],
      });
    }
  }

  root.addEventListener('pointerover', onPointerOver);
  root.addEventListener('pointerout', onPointerOut);
  root.addEventListener('touchstart', onTouchStart, { passive: true });
  root.addEventListener('touchmove', onTouchMove, { passive: true });
  root.addEventListener('touchend', onTouchEnd, { passive: true });
  root.addEventListener('click', onClickCapture, true);
  root.addEventListener('focusout', onFocusOut);
  root.addEventListener('keydown', onKeyDown, true);
  doc.addEventListener('visibilitychange', onVisibilityChange);

  ensureButtons();

  const destroy = (): void => {
    if (disposed) return;
    disposed = true;
    stop();
    docObserver?.disconnect();
    treeObserver?.disconnect();
    unsubPerf();
    unsubToggle();
    unsubBusy();
    unholdStartup();
    reducedMql?.removeEventListener?.('change', onReducedMotionChange);
    root.removeEventListener('pointerover', onPointerOver);
    root.removeEventListener('pointerout', onPointerOut);
    root.removeEventListener('touchstart', onTouchStart);
    root.removeEventListener('touchmove', onTouchMove);
    root.removeEventListener('touchend', onTouchEnd);
    root.removeEventListener('click', onClickCapture, true);
    root.removeEventListener('focusout', onFocusOut);
    root.removeEventListener('keydown', onKeyDown, true);
    doc.removeEventListener('visibilitychange', onVisibilityChange);
    for (const btn of injectedButtons) btn.remove();
    injectedButtons.clear();
  };

  return {
    play,
    pause,
    resume,
    replay,
    stop: () => stop(),
    sync: ensureButtons,
    getState: () => state,
    getActiveCard: () => activeCard,
    getProgress: () => activeProgress,
    getStats: () => ({
      activeDecoders,
      activeFrames,
      activePlayObservers,
      playCount,
      stopCount,
    }),
    destroy,
  };
}
